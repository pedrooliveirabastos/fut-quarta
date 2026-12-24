"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { requirePeladaAdmin, requireUser } from "@/lib/auth/session";
import { createPlayer } from "@/lib/jornada/players";
import { createClient } from "@/lib/supabase/server";
import { drawByTiers, drawGoalkeepers, drawRandom } from "@/lib/jornada/draw";
import { getGames, getPresence } from "@/lib/jornada/data";
import { planFillIns } from "@/lib/jornada/fill-in";
import { nextMatchup } from "@/lib/jornada/rotation";
import { lerCores, PALETA, trocarCor } from "@/lib/jornada/cores";
import { sendDayStarted, sendNotifications } from "@/lib/notificacoes/enviar";
import { planPresence } from "@/lib/jornada/presenca";
import type { Result } from "@/components/use-action";

// Toda ação confere o papel no servidor; o RLS no banco é a última barreira.

const id = z.uuid();
const team = z.number().int().min(1).max(6);
const MISSING_TIER = "Coloque todos os jogadores em um tier antes de sortear.";
const FAIL: Result = { ok: false, message: "Não deu certo. Recarregue a página e tente de novo." };

function done(error: unknown): Result {
  if (error) {
    console.error(error);
    return FAIL;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

// O papel é por pelada: descobre a pelada do dia (ou da partida) antes de agir.
async function dayAdmin(dayId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("peladas").select("group_id").eq("id", id.parse(dayId)).maybeSingle();
  if (!data) redirect("/");
  const session = await requirePeladaAdmin(data.group_id);
  return { session, supabase };
}

async function gameAdmin(gameId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("games").select("pelada_id").eq("id", id.parse(gameId)).maybeSingle();
  if (!data) redirect("/");
  return dayAdmin(data.pelada_id);
}

async function eventAdmin(eventId: number) {
  const supabase = await createClient();
  const { data } = await supabase.from("game_events").select("game_id").eq("id", z.number().int().parse(eventId)).maybeSingle();
  if (!data) redirect("/");
  return gameAdmin(data.game_id);
}

// ------------------------------------------------------------- presença ----

const listItem = z.object({ athleteId: id, isGoalkeeper: z.boolean() });

/**
 * "Pronto": grava a lista do dia de uma vez (só a diferença para o que já está no banco),
 * avisa quem entrou e volta para o dia. Repetir a chamada converge para o mesmo resultado.
 */
export async function saveListAction(peladaId: string, rawItems: { athleteId: string; isGoalkeeper: boolean }[]): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const pid = id.parse(peladaId);
  const items = z.array(listItem).max(300).parse(rawItems);

  const saved = await supabase.from("pelada_players").select("athlete_id, is_goalkeeper").eq("pelada_id", pid);
  if (saved.error) return done(saved.error);
  const plan = planPresence(
    saved.data.map((p) => ({ athleteId: p.athlete_id, isGoalkeeper: p.is_goalkeeper })),
    items,
  );

  // goleiro fica fora dos times e dos tiers
  const asKeeper = { is_goalkeeper: true, team_no: null, tier: null, tier_order: null, gk_slot: null };
  if (plan.remove.length) {
    const { error } = await supabase.from("pelada_players").delete().eq("pelada_id", pid).in("athlete_id", plan.remove);
    if (error) return done(error);
  }
  if (plan.add.length) {
    const { error } = await supabase
      .from("pelada_players")
      .upsert(
        // todas as linhas com as mesmas colunas: no envio em lote o que falta vira null, e não o padrão
        plan.add.map((a) => ({ pelada_id: pid, athlete_id: a.athleteId, ...(a.isGoalkeeper ? asKeeper : { ...asKeeper, is_goalkeeper: false }) })),
        { onConflict: "pelada_id,athlete_id", ignoreDuplicates: true },
      );
    if (error) return done(error);
  }
  if (plan.goalkeeperOn.length) {
    const { error } = await supabase.from("pelada_players").update(asKeeper).eq("pelada_id", pid).in("athlete_id", plan.goalkeeperOn);
    if (error) return done(error);
  }
  if (plan.goalkeeperOff.length) {
    const { error } = await supabase
      .from("pelada_players")
      .update({ is_goalkeeper: false, gk_slot: null })
      .eq("pelada_id", pid)
      .in("athlete_id", plan.goalkeeperOff);
    if (error) return done(error);
  }

  // sem segurar a tela do admin; o banco só entrega cada aviso uma vez por jogador
  after(() => sendDayStarted(pid));
  revalidatePath("/", "layout");
  redirect(`/dias/${pid}`);
}

/** Modo fixo: põe o goleiro em um gol; quem estava lá troca de lugar com ele. */
export async function setGoalkeeperSlotAction(peladaId: string, athleteId: string, slot: 1 | 2): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const { error } = await supabase.rpc("set_goalkeeper_slot", {
    p_pelada_id: id.parse(peladaId),
    p_athlete_id: id.parse(athleteId),
    p_slot: z.union([z.literal(1), z.literal(2)]).parse(slot),
  });
  return done(error);
}

// Jogador novo: nasce inativo (sem conta) e vinculado à pelada. Entrar na lista do dia é
// com o admin, que marca e confirma a lista; aqui só devolve o atleta para a tela.
export type NewPlayer = { id: string; name: string; fullName: string };

export async function createPlayerAction(peladaId: string, rawName: string, rawNickname: string): Promise<Result & { player?: NewPlayer }> {
  const { session, supabase } = await dayAdmin(peladaId);
  const created = await createPlayer(supabase, session.groupId, rawName, rawNickname);
  if (!created.ok) return created;

  const { data: athlete, error } = await supabase
    .from("athletes")
    .select("id, name, profile:profiles!athletes_user_id_fkey(display_name)")
    .eq("group_id", session.groupId)
    .eq("user_id", created.userId)
    .single();
  if (error || !athlete) {
    console.error(error);
    return FAIL;
  }
  revalidatePath("/", "layout");
  return { ok: true, player: { id: athlete.id, name: athlete.name, fullName: athlete.profile?.display_name ?? athlete.name } };
}

// ---------------------------------------------------------------- times ----

export async function setTeamCountAction(peladaId: string, count: number): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const n = z.number().int().min(2).max(6).parse(count);
  const pid = id.parse(peladaId);
  // com o dia em andamento, não dá para tirar um time que já jogou (quebraria a fila de quem entra)
  const used = await supabase.from("games").select("id", { count: "exact", head: true }).eq("pelada_id", pid).or(`team_a.gt.${n},team_b.gt.${n}`);
  if (used.error) return done(used.error);
  if ((used.count ?? 0) > 0) return { ok: false, message: "Esse time já jogou hoje. Não dá para tirar o time." };
  const { error } = await supabase.from("peladas").update({ team_count: n }).eq("id", pid);
  if (error) return done(error);
  // quem estava em um time que deixou de existir volta a ficar sem time
  const cleared = await supabase.from("pelada_players").update({ team_no: null }).eq("pelada_id", pid).gt("team_no", n);
  return done(cleared.error);
}

export async function setTeamAction(peladaId: string, athleteId: string, teamNo: number | null): Promise<Result> {
  // a leitura da presença não depende da checagem de papel: as duas andam juntas
  const [{ supabase }, presence] = await Promise.all([dayAdmin(peladaId), getPresence(id.parse(peladaId))]);
  // com tiers, todo mundo precisa ter um antes de montar os times
  const line = presence.filter((p) => !p.isGoalkeeper);
  if (line.some((p) => p.tier !== null) && line.some((p) => p.tier === null)) {
    return { ok: false, message: MISSING_TIER.replace("sortear", "montar os times") };
  }
  const { error } = await supabase
    .from("pelada_players")
    .update({ team_no: teamNo === null ? null : team.parse(teamNo) })
    .match({ pelada_id: id.parse(peladaId), athlete_id: id.parse(athleteId) });
  return done(error);
}

const colorKey = z.enum(PALETA.map((c) => c.key) as [string, ...string[]]);

/** Troca a cor de um time no dia. Se outro time já usa a cor, os dois trocam. */
export async function setTeamColorAction(peladaId: string, teamNo: number, color: string): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const pid = id.parse(peladaId);
  const { data, error: readError } = await supabase.from("peladas").select("team_colors").eq("id", pid).single();
  if (readError) return done(readError);
  const novas = trocarCor(lerCores(data.team_colors), team.parse(teamNo), colorKey.parse(color) as Parameters<typeof trocarCor>[2]);
  const { error } = await supabase.from("peladas").update({ team_colors: novas }).eq("id", pid);
  if (error?.code === "23514") return { ok: false, message: error.message };
  return done(error);
}

/** Troca de lugar dois jogadores que estão em times diferentes (ou um sem time). */
export async function swapTeamsAction(peladaId: string, athleteA: string, athleteB: string): Promise<Result> {
  const [{ supabase }, presence] = await Promise.all([dayAdmin(peladaId), getPresence(id.parse(peladaId))]);
  const a = presence.find((p) => p.athleteId === id.parse(athleteA));
  const b = presence.find((p) => p.athleteId === id.parse(athleteB));
  if (!a || !b || a.athleteId === b.athleteId) return { ok: false, message: "Escolha dois jogadores da lista do dia." };
  const line = presence.filter((p) => !p.isGoalkeeper);
  if (line.some((p) => p.tier !== null) && line.some((p) => p.tier === null)) {
    return { ok: false, message: MISSING_TIER.replace("sortear", "montar os times") };
  }
  const pid = id.parse(peladaId);
  const [first, second] = await Promise.all([
    supabase.from("pelada_players").update({ team_no: b.team }).match({ pelada_id: pid, athlete_id: a.athleteId }),
    supabase.from("pelada_players").update({ team_no: a.team }).match({ pelada_id: pid, athlete_id: b.athleteId }),
  ]);
  return done(first.error ?? second.error);
}

const tierList = z.array(z.array(id).max(60)).max(20);

/** Grava os tiers (cada lista em ordem do melhor para o pior), numa chamada só. */
export async function saveTiersAction(peladaId: string, tiers: string[][]): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const { error } = await supabase.rpc("set_tiers", { p_pelada_id: id.parse(peladaId), p_tiers: tierList.parse(tiers) });
  return done(error);
}

/**
 * Sorteia os times. Com tiers, cada time recebe um jogador de cada tier. No modo "goleiro
 * acompanha o time", os goleiros são sorteados primeiro (um por time) e contam no tamanho.
 */
export async function drawTeamsAction(peladaId: string): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const pid = id.parse(peladaId);
  const { data: pelada, error } = await supabase.from("peladas").select("team_count, goalkeeper_mode").eq("id", pid).single();
  if (error) return done(error);

  const presence = await getPresence(pid);
  const players = presence.filter((p) => !p.isGoalkeeper);
  if (players.length < pelada.team_count) {
    return { ok: false, message: "Adicione pelo menos um jogador de linha para cada time." };
  }
  const tiered = players.some((p) => p.tier !== null);
  if (tiered && players.some((p) => p.tier === null)) return { ok: false, message: MISSING_TIER };

  const keepers = pelada.goalkeeper_mode === "team" ? drawGoalkeepers(presence.filter((p) => p.isGoalkeeper).map((p) => p.athleteId), pelada.team_count) : [];
  const load = Array.from({ length: pelada.team_count }, (_, t) => keepers.filter((k) => k.team === t + 1).length);
  const lineDraw = tiered
    ? drawByTiers(players.map((p) => ({ id: p.athleteId, tier: p.tier })), pelada.team_count, Math.random, load)
    : drawRandom(players.map((p) => p.athleteId), pelada.team_count, Math.random, load);
  const draw = [...keepers, ...lineDraw];

  // sorteio novo: goleiro que ficou de fora não guarda o time do sorteio anterior
  const reset = await supabase.from("pelada_players").update({ team_no: null }).eq("pelada_id", pid).eq("is_goalkeeper", true);
  if (reset.error) return done(reset.error);

  const results = await Promise.all(
    Array.from({ length: pelada.team_count }, (_, i) => i + 1).map((t) =>
      supabase
        .from("pelada_players")
        .update({ team_no: t })
        .eq("pelada_id", pid)
        .in("athlete_id", draw.filter((d) => d.team === t).map((d) => d.id)),
    ),
  );
  return done(results.find((r) => r.error)?.error);
}

// ------------------------------------------------------------- partidas ----

const chosenTeams = z.tuple([z.number().int().min(1).max(6), z.number().int().min(1).max(6)]);

/** Começa a próxima partida (ou volta para a que está rolando). */
export async function startNextGameAction(peladaId: string, chosen?: [number, number]): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const pid = id.parse(peladaId);
  const games = await getGames(pid);

  if (!games.some((g) => !g.ended)) {
    const { data: pelada, error } = await supabase.from("peladas").select("team_count").eq("id", pid).single();
    if (error) return done(error);
    const undecided = games.find((g) => g.stays === null);
    if (undecided) redirect(`/dias/${pid}/fim/${undecided.id}`);

    // o admin pode escolher os dois times; sem escolha, vale o confronto sugerido pela fila
    const picked = chosenTeams.safeParse(chosen);
    if (chosen && (!picked.success || picked.data.some((t) => t > pelada.team_count) || picked.data[0] === picked.data[1])) {
      return { ok: false, message: "Escolha dois times diferentes que existam neste dia." };
    }
    const [a, b] = picked.success ? picked.data : nextMatchup(pelada.team_count, games);
    const presence = await getPresence(pid);
    if (![a, b].every((t) => presence.some((p) => p.team === t))) {
      return { ok: false, message: "Monte os times antes de começar: todo time precisa de jogador." };
    }
    const started = await supabase.rpc("start_game", { p_pelada_id: pid, p_team_a: a, p_team_b: b });
    if (started.error) return done(started.error);
    revalidatePath("/", "layout");
  }
  redirect(`/dias/${pid}/jogo`);
}

export async function toggleTimerAction(gameId: string): Promise<Result> {
  const { supabase } = await gameAdmin(gameId);
  const { error } = await supabase.rpc("toggle_timer", { p_game_id: id.parse(gameId) });
  return done(error);
}

/** +1 minuto no tempo da partida em andamento. */
export async function addGameMinuteAction(gameId: string): Promise<Result> {
  const { supabase } = await gameAdmin(gameId);
  const { error } = await supabase.rpc("add_game_minute", { p_game_id: id.parse(gameId) });
  return done(error);
}

/** Troca os lados do campo; com goleiro fixo, o goleiro fica no gol. */
export async function swapSidesAction(gameId: string): Promise<Result> {
  const { supabase } = await gameAdmin(gameId);
  const { error } = await supabase.rpc("swap_sides", { p_game_id: id.parse(gameId) });
  if (error?.code === "23514") return { ok: false, message: error.message };
  return done(error);
}

const goalInput = z.object({
  gameId: id,
  team,
  scorerId: id.nullable(), // null = gol contra
  assistId: id.nullable(),
  atMs: z.number().int().min(0).max(36_000_000),
});

/**
 * Quem não está na partida (alguém que completou o time) entra por este time, sem tirar
 * ninguém. Só entra quem está na lista do dia. Devolve o erro a mostrar, ou null.
 */
async function completeTeam(supabase: Awaited<ReturnType<typeof createClient>>, gameId: string, teamNo: number, involved: string[]): Promise<Result | null> {
  if (involved.length === 0) return null;
  const { data: rows, error: readError } = await supabase
    .from("game_players")
    .select("athlete_id, team_no, is_out")
    .eq("game_id", gameId)
    .in("athlete_id", involved);
  if (readError) return done(readError);
  const plan = planFillIns(
    rows.map((r) => ({ athleteId: r.athlete_id, team: r.team_no, isOut: r.is_out })),
    teamNo,
    involved,
  );
  if ("error" in plan) return { ok: false, message: plan.error };
  if (plan.add.length > 0) {
    const { data: game, error: gameError } = await supabase.from("games").select("pelada_id").eq("id", gameId).single();
    if (gameError) return done(gameError);
    // só entra quem está na lista do dia (quem não está, adiciona em "Editar lista" antes)
    const listed = await supabase.from("pelada_players").select("athlete_id").eq("pelada_id", game.pelada_id).in("athlete_id", plan.add);
    if (listed.error) return done(listed.error);
    if (listed.data.length < plan.add.length) {
      return { ok: false, message: "Esse jogador não está na lista do dia. Adicione em Editar lista antes." };
    }
    const joined = await supabase
      .from("game_players")
      .upsert(plan.add.map((athlete_id) => ({ game_id: gameId, athlete_id, team_no: teamNo, is_goalkeeper: false, is_out: false })), {
        onConflict: "game_id,athlete_id",
      });
    if (joined.error) return done(joined.error);
  }
  return null;
}

export async function addGoalAction(input: z.infer<typeof goalInput>): Promise<Result> {
  const { supabase } = await gameAdmin(input.gameId);
  const g = goalInput.parse(input);
  const assistId = g.scorerId && g.assistId !== g.scorerId ? g.assistId : null;

  const involved = [g.scorerId, assistId].filter((x): x is string => x !== null);
  const filled = await completeTeam(supabase, g.gameId, g.team, involved);
  if (filled) return filled;

  const { error } = await supabase.from("game_events").insert({
    game_id: g.gameId,
    kind: g.scorerId ? "goal" : "own_goal",
    team_no: g.team,
    athlete_id: g.scorerId,
    assist_id: assistId,
    at_ms: g.atMs,
  });
  return done(error);
}

export async function penaltySaveAction(gameId: string, teamNo: number, goalkeeperId: string, atMs: number): Promise<Result> {
  const { supabase } = await gameAdmin(gameId);
  const { error } = await supabase.from("game_events").insert({
    game_id: id.parse(gameId),
    kind: "penalty_save",
    team_no: team.parse(teamNo),
    athlete_id: id.parse(goalkeeperId),
    at_ms: z.number().int().min(0).parse(atMs),
  });
  return done(error);
}

const goalEdit = z.object({ eventId: z.number().int(), scorerId: id.nullable(), assistId: id.nullable() });

/**
 * Corrige quem fez o gol e quem deu a assistência (durante ou depois da partida). Minuto,
 * time e ordem do lance não mudam, então o placar e o vencedor continuam valendo.
 */
export async function updateGoalAction(input: z.infer<typeof goalEdit>): Promise<Result> {
  const { supabase } = await eventAdmin(input.eventId);
  const g = goalEdit.parse(input);

  const { data: event, error: readError } = await supabase.from("game_events").select("game_id, kind, team_no").eq("id", g.eventId).single();
  if (readError) return done(readError);
  if (event.kind === "penalty_save") return { ok: false, message: "Só gol pode ser corrigido. Para um pênalti, apague e lance de novo." };

  // gol contra não tem autor nem assistência; assistência não pode ser de quem fez o gol
  const assistId = g.scorerId && g.assistId !== g.scorerId ? g.assistId : null;
  const filled = await completeTeam(supabase, event.game_id, event.team_no, [g.scorerId, assistId].filter((x): x is string => x !== null));
  if (filled) return filled;

  const { error } = await supabase
    .from("game_events")
    .update({ kind: g.scorerId ? "goal" : "own_goal", athlete_id: g.scorerId, assist_id: assistId })
    .eq("id", g.eventId);
  return done(error);
}

export async function deleteEventAction(eventId: number): Promise<Result> {
  const { supabase } = await eventAdmin(eventId);
  const { error } = await supabase.from("game_events").delete().eq("id", z.number().int().parse(eventId));
  return done(error);
}

export async function substituteAction(gameId: string, outId: string, inId: string): Promise<Result> {
  const { supabase } = await gameAdmin(gameId);
  const { error } = await supabase.rpc("substitute", {
    p_game_id: id.parse(gameId),
    p_out: id.parse(outId),
    p_in: id.parse(inId),
  });
  return done(error);
}

/**
 * Quem completa o time durante a partida (ou depois, na correção): entra por este time sem tirar
 * ninguém e ganha a partida e o resultado nas estatísticas, mesmo sem marcar gol. Quem já tinha
 * saído deste mesmo time volta a ficar em campo. Só entra quem está na lista do dia.
 */
export async function addPlayerToGameAction(gameId: string, teamNo: number, athleteId: string): Promise<Result> {
  const { supabase } = await gameAdmin(gameId);
  const gid = id.parse(gameId);
  const aid = id.parse(athleteId);
  const t = team.parse(teamNo);
  const { data: game, error: gameError } = await supabase.from("games").select("pelada_id, team_a, team_b").eq("id", gid).single();
  if (gameError) return done(gameError);
  if (t !== game.team_a && t !== game.team_b) return { ok: false, message: "Esse time não joga nesta partida." };

  const { data: current, error: readError } = await supabase.from("game_players").select("team_no").match({ game_id: gid, athlete_id: aid }).maybeSingle();
  if (readError) return done(readError);
  if (current && current.team_no !== t) return { ok: false, message: "Esse jogador está no outro time nesta partida." };
  if (current) {
    return done((await supabase.from("game_players").update({ is_out: false }).match({ game_id: gid, athlete_id: aid })).error);
  }

  const listed = await supabase.from("pelada_players").select("athlete_id").match({ pelada_id: game.pelada_id, athlete_id: aid });
  if (listed.error) return done(listed.error);
  if (listed.data.length === 0) return { ok: false, message: "Esse jogador não está na lista do dia. Adicione em Editar lista antes." };
  const { error } = await supabase.from("game_players").insert({ game_id: gid, athlete_id: aid, team_no: t, is_goalkeeper: false, is_out: false });
  return done(error);
}

/** Marca que o jogador saiu da partida (ou voltou). Continua contando a partida para ele. */
export async function setPlayerOutAction(gameId: string, athleteId: string, isOut: boolean): Promise<Result> {
  const { supabase } = await gameAdmin(gameId);
  const { error } = await supabase
    .from("game_players")
    .update({ is_out: z.boolean().parse(isOut) })
    .match({ game_id: id.parse(gameId), athlete_id: id.parse(athleteId), is_goalkeeper: false });
  return done(error);
}

/** Tira o jogador da partida de vez (entrou por engano): a partida deixa de contar para ele. */
export async function removePlayerFromGameAction(gameId: string, athleteId: string): Promise<Result> {
  const { supabase } = await gameAdmin(gameId);
  const gid = id.parse(gameId);
  const aid = id.parse(athleteId);
  const events = await supabase.from("game_events").select("id", { count: "exact", head: true }).eq("game_id", gid).or(`athlete_id.eq.${aid},assist_id.eq.${aid}`);
  if (events.error) return done(events.error);
  if ((events.count ?? 0) > 0) return { ok: false, message: "Esse jogador tem gol ou assistência na partida. Corrija os lances antes." };
  const { error } = await supabase.from("game_players").delete().match({ game_id: gid, athlete_id: aid, is_goalkeeper: false });
  return done(error);
}

/** Coloca um goleiro em um lado que está sem. */
export async function addGoalkeeperAction(gameId: string, teamNo: number, athleteId: string): Promise<Result> {
  const { supabase } = await gameAdmin(gameId);
  const { error } = await supabase.from("game_players").upsert({
    game_id: id.parse(gameId),
    athlete_id: id.parse(athleteId),
    team_no: team.parse(teamNo),
    is_goalkeeper: true,
    is_out: false,
  });
  if (error) return done(error);

  // modo fixo: o goleiro que entrou passa a ser o do gol daquele lado (1 = primeiro time)
  const { data: game } = await supabase.from("games").select("pelada_id, team_a, peladas!inner(goalkeeper_mode)").eq("id", id.parse(gameId)).single();
  if (game?.peladas.goalkeeper_mode === "fixed") {
    const slot = teamNo === game.team_a ? 1 : 2;
    const keeper = { pelada_id: game.pelada_id, athlete_id: athleteId };
    const freed = await supabase.from("pelada_players").update({ gk_slot: null }).or(`gk_slot.eq.${slot},athlete_id.eq.${id.parse(athleteId)}`).eq("pelada_id", game.pelada_id);
    if (freed.error) return done(freed.error);
    const set = await supabase.from("pelada_players").update({ gk_slot: slot }).match(keeper).eq("is_goalkeeper", true);
    return done(set.error);
  }
  return done(null);
}

export async function endGameAction(peladaId: string, gameId: string): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const { error } = await supabase.rpc("end_game", { p_game_id: id.parse(gameId) });
  if (error) return done(error);
  revalidatePath("/", "layout");
  redirect(`/dias/${id.parse(peladaId)}/fim/${gameId}`);
}

export async function decideTieAction(gameId: string, stays: number): Promise<Result> {
  const { supabase } = await gameAdmin(gameId);
  const { error } = await supabase
    .from("games")
    .update({ stays: z.number().int().min(0).max(6).parse(stays) })
    .eq("id", id.parse(gameId));
  return done(error);
}

export async function deleteGameAction(peladaId: string, gameId: string): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const { error } = await supabase.from("games").delete().eq("id", id.parse(gameId));
  if (error) return done(error);
  revalidatePath("/", "layout");
  redirect(`/dias/${id.parse(peladaId)}`);
}

// ------------------------------------------------------------------ dia ----

export async function closePeladaAction(peladaId: string): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const { error } = await supabase.rpc("close_pelada", { p_pelada_id: id.parse(peladaId) });
  if (error?.code === "23514") return { ok: false, message: "Encerre a partida em andamento primeiro." };
  // avisa quem jogou que a votação abriu, sem segurar a tela do admin
  if (!error) after(() => sendNotifications(peladaId));
  return done(error);
}

export async function reopenPeladaAction(peladaId: string): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const { error } = await supabase
    .from("peladas")
    .update({ status: "open", voting_closes_at: null })
    .eq("id", id.parse(peladaId));
  return done(error);
}

export async function closeVotingAction(peladaId: string): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const { error } = await supabase
    .from("peladas")
    .update({ voting_closes_at: new Date().toISOString() })
    .eq("id", id.parse(peladaId));
  return done(error);
}

export async function deletePeladaAction(peladaId: string): Promise<Result> {
  const { session, supabase } = await dayAdmin(peladaId);
  const { error } = await supabase.from("peladas").delete().eq("id", id.parse(peladaId));
  if (error) return done(error);
  revalidatePath("/", "layout");
  redirect(`/peladas/${session.groupId}`);
}

// -------------------------------------------------------------- votação ----

export async function voteAction(peladaId: string, mvpId: string, bagreId: string): Promise<Result> {
  const session = await requireUser();
  const supabase = await createClient();
  const pid = id.parse(peladaId);
  const votes = [
    { category: "mvp", athlete_id: id.parse(mvpId) },
    { category: "bagre", athlete_id: id.parse(bagreId) },
  ].map((v) => ({ ...v, pelada_id: pid, voter_id: session.userId }));

  // o voto é único e definitivo: os dois entram juntos e o banco recusa um segundo voto
  const { error } = await supabase.from("votes").insert(votes);
  if (error?.code === "23505") return { ok: false, message: "Você já votou neste dia. O voto não pode ser trocado." };
  if (error?.code === "42501") return { ok: false, message: "A votação já fechou ou você não jogou nesse dia." };
  return done(error);
}
