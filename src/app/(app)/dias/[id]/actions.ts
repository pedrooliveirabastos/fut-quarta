"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { requirePeladaAdmin, requireUser } from "@/lib/auth/session";
import { displayNameSchema, nicknameSchema } from "@/lib/validation/schemas";
import { createClient } from "@/lib/supabase/server";
import { drawByTiers, drawRandom } from "@/lib/jornada/draw";
import { getGames, getPresence } from "@/lib/jornada/data";
import { nextMatchup } from "@/lib/jornada/rotation";
import { sendNotifications } from "@/lib/notificacoes/enviar";
import type { Result } from "@/components/use-action";

// Toda ação confere o papel no servidor; o RLS no banco é a última barreira.

const id = z.uuid();
const team = z.number().int().min(1).max(6);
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

export async function setPresentAction(peladaId: string, athleteId: string, present: boolean): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const key = { pelada_id: id.parse(peladaId), athlete_id: id.parse(athleteId) };
  const { error } = present
    ? await supabase.from("pelada_players").upsert(key, { onConflict: "pelada_id,athlete_id", ignoreDuplicates: true })
    : await supabase.from("pelada_players").delete().match(key);
  return done(error);
}

export async function setGoalkeeperAction(peladaId: string, athleteId: string, value: boolean): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const { error } = await supabase
    .from("pelada_players")
    // goleiro fica fora dos times e dos tiers
    .update(value ? { is_goalkeeper: true, team_no: null, tier: null, tier_order: null } : { is_goalkeeper: false })
    .match({ pelada_id: id.parse(peladaId), athlete_id: id.parse(athleteId) });
  return done(error);
}

// Jogador novo: nasce inativo (sem conta), vinculado a esta pelada, e já entra na lista do dia.
export async function createPlayerAction(peladaId: string, rawName: string, rawNickname: string): Promise<Result> {
  const { session, supabase } = await dayAdmin(peladaId);
  const parsed = z
    .object({ name: displayNameSchema, nickname: nicknameSchema })
    .safeParse({ name: rawName, nickname: rawNickname });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Confira o nome e o apelido." };

  const { data: userId, error } = await supabase.rpc("create_player", {
    p_group_id: session.groupId,
    p_name: parsed.data.name,
    p_nickname: parsed.data.nickname,
  });
  if (error?.code === "23505") {
    // o banco diz qual dos dois repetiu; o índice único (corrida) fala o nome da coluna
    const nick = error.details === "nickname" || error.message.includes("nickname");
    return { ok: false, message: nick ? "Esse apelido já existe. Escolha outro." : "Esse nome já existe. Escolha outro." };
  }
  if (error || !userId) return done(error);

  const { data: athlete, error: athleteError } = await supabase
    .from("athletes")
    .select("id")
    .eq("group_id", session.groupId)
    .eq("user_id", userId)
    .single();
  if (athleteError || !athlete) return done(athleteError);
  return setPresentAction(peladaId, athlete.id, true);
}

// ---------------------------------------------------------------- times ----

export async function setTeamCountAction(peladaId: string, count: number): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const n = z.number().int().min(2).max(6).parse(count);
  const pid = id.parse(peladaId);
  const { error } = await supabase.from("peladas").update({ team_count: n }).eq("id", pid);
  if (error) return done(error);
  // quem estava em um time que deixou de existir volta a ficar sem time
  const cleared = await supabase.from("pelada_players").update({ team_no: null }).eq("pelada_id", pid).gt("team_no", n);
  return done(cleared.error);
}

export async function setTeamAction(peladaId: string, athleteId: string, teamNo: number | null): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const { error } = await supabase
    .from("pelada_players")
    .update({ team_no: teamNo === null ? null : team.parse(teamNo) })
    .match({ pelada_id: id.parse(peladaId), athlete_id: id.parse(athleteId) });
  return done(error);
}

const tierList = z.array(z.array(id).max(60)).max(20);

/** Grava os tiers (cada lista em ordem do melhor para o pior). */
export async function saveTiersAction(peladaId: string, tiers: string[][]): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const pid = id.parse(peladaId);
  const parsed = tierList.parse(tiers);
  const cleared = await supabase.from("pelada_players").update({ tier: null, tier_order: null }).eq("pelada_id", pid);
  if (cleared.error) return done(cleared.error);

  const results = await Promise.all(
    parsed.flatMap((ids, t) =>
      ids.map((athleteId, order) =>
        supabase
          .from("pelada_players")
          .update({ tier: t + 1, tier_order: order + 1 })
          .match({ pelada_id: pid, athlete_id: athleteId }),
      ),
    ),
  );
  return done(results.find((r) => r.error)?.error);
}

export async function drawTeamsAction(peladaId: string, useTiers: boolean, reshuffle: boolean): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const pid = id.parse(peladaId);
  const { data: pelada, error } = await supabase.from("peladas").select("team_count").eq("id", pid).single();
  if (error) return done(error);

  const players = (await getPresence(pid)).filter((p) => !p.isGoalkeeper);
  if (players.length < pelada.team_count) {
    return { ok: false, message: "Adicione pelo menos um jogador de linha para cada time." };
  }
  const draw = useTiers
    ? drawByTiers(
        players.map((p) => ({ id: p.athleteId, tier: p.tier, order: p.tierOrder })),
        pelada.team_count,
        reshuffle,
      )
    : drawRandom(players.map((p) => p.athleteId), pelada.team_count);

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

/** Começa a próxima partida (ou volta para a que está rolando). */
export async function startNextGameAction(peladaId: string): Promise<Result> {
  const { supabase } = await dayAdmin(peladaId);
  const pid = id.parse(peladaId);
  const games = await getGames(pid);

  if (!games.some((g) => !g.ended)) {
    const { data: pelada, error } = await supabase.from("peladas").select("team_count").eq("id", pid).single();
    if (error) return done(error);
    const undecided = games.find((g) => g.stays === null);
    if (undecided) redirect(`/dias/${pid}/fim/${undecided.id}`);

    const [a, b] = nextMatchup(pelada.team_count, games);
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

const goalInput = z.object({
  gameId: id,
  team,
  scorerId: id.nullable(), // null = gol contra
  assistId: id.nullable(),
  atMs: z.number().int().min(0).max(36_000_000),
});

export async function addGoalAction(input: z.infer<typeof goalInput>): Promise<Result> {
  const { supabase } = await gameAdmin(input.gameId);
  const g = goalInput.parse(input);
  const { error } = await supabase.from("game_events").insert({
    game_id: g.gameId,
    kind: g.scorerId ? "goal" : "own_goal",
    team_no: g.team,
    athlete_id: g.scorerId,
    assist_id: g.scorerId && g.assistId !== g.scorerId ? g.assistId : null,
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
  return done(error);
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

  // trocar de voto = apagar e inserir de novo
  const removed = await supabase.from("votes").delete().match({ pelada_id: pid, voter_id: session.userId });
  if (removed.error) return done(removed.error);
  const { error } = await supabase.from("votes").insert(votes);
  if (error?.code === "42501") return { ok: false, message: "A votação já fechou ou você não jogou nesse dia." };
  return done(error);
}
