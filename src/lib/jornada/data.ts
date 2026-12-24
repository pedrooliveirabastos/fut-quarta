import "server-only";
import { notFound } from "next/navigation";
import { requirePelada, requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { type GoalkeeperMode, type TieRule, uuidSchema } from "@/lib/validation/schemas";

// Leitura das peladas. O RLS garante que só membros do grupo enxergam.

function fail(what: string, error: unknown): never {
  throw new Error(`Falha ao carregar ${what}`, { cause: error });
}

/** Id fora do formato vira 404 antes de ir ao banco (senão o Postgres dá erro). */
function assertId(id: string) {
  if (!uuidSchema.safeParse(id).success) notFound();
}

// getPelada, getGames e getPresence podem rodar juntos num Promise.all: o RLS
// já limita a leitura aos membros, e a sessão é checada em getPelada.
// ("pelada" no banco é o dia de fut; a pelada em si é o grupo.)
export async function getPelada(id: string) {
  assertId(id);
  const supabase = await createClient();
  const [, { data, error }] = await Promise.all([
    requireUser(),
    supabase
      .from("peladas")
      .select("id, day, status, team_count, voting_closes_at, group_id, duration_min, first_duration_min, goal_limit, first_goal_limit, tie_rule, goalkeeper_mode")
      .eq("id", id)
      .maybeSingle(),
  ]);
  if (error) fail("o dia de fut", error);
  if (!data) notFound();
  // session.isAdmin vale para a pelada deste dia
  const session = await requirePelada(data.group_id);
  return { session, supabase, pelada: data };
}

export type Present = {
  athleteId: string;
  name: string;
  userId: string | null;
  /** versão da foto de quem tem conta (null = sem foto) */
  avatarV: number | null;
  isGoalkeeper: boolean;
  gkSlot: number | null;
  tier: number | null;
  tierOrder: number | null;
  team: number | null;
};

export async function getPresence(peladaId: string): Promise<Present[]> {
  assertId(peladaId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pelada_players")
    .select("athlete_id, is_goalkeeper, gk_slot, tier, tier_order, team_no, athlete:athletes!inner(name, user_id, profile:profiles!athletes_user_id_fkey(avatar_v))")
    .eq("pelada_id", peladaId)
    .order("added_at");
  if (error) fail("a presença", error);
  return data.map((p) => ({
    athleteId: p.athlete_id,
    name: p.athlete.name,
    userId: p.athlete.user_id,
    avatarV: p.athlete.profile?.avatar_v ?? null,
    isGoalkeeper: p.is_goalkeeper,
    gkSlot: p.gk_slot,
    tier: p.tier,
    tierOrder: p.tier_order,
    team: p.team_no,
  }));
}

export type GameEvent = {
  id: number;
  kind: "goal" | "own_goal" | "penalty_save";
  team: number;
  athleteId: string | null;
  assistId: string | null;
  atMs: number;
};

export type Game = {
  id: string;
  number: number;
  teamA: number;
  teamB: number;
  scoreA: number;
  scoreB: number;
  durationS: number;
  goalLimit: number;
  elapsedMs: number;
  runningSince: string | null;
  ended: boolean;
  stays: number | null;
  events: GameEvent[];
  players: { athleteId: string; name: string; team: number; isGoalkeeper: boolean; isOut: boolean }[];
};

export async function getGames(peladaId: string): Promise<Game[]> {
  assertId(peladaId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("games")
    .select(
      "*, game_events(id, kind, team_no, athlete_id, assist_id, at_ms), game_players(athlete_id, team_no, is_goalkeeper, is_out, athlete:athletes!inner(name))",
    )
    .eq("pelada_id", peladaId)
    .order("number")
    .order("id", { referencedTable: "game_events" });
  if (error) fail("as partidas", error);

  return data.map((g) => {
    const events = g.game_events.map((e) => ({
      id: e.id,
      kind: e.kind as GameEvent["kind"],
      team: e.team_no,
      athleteId: e.athlete_id,
      assistId: e.assist_id,
      atMs: e.at_ms,
    }));
    const score = (team: number) => events.filter((e) => e.team === team && e.kind !== "penalty_save").length;
    return {
      id: g.id,
      number: g.number,
      teamA: g.team_a,
      teamB: g.team_b,
      scoreA: score(g.team_a),
      scoreB: score(g.team_b),
      durationS: g.duration_s,
      goalLimit: g.goal_limit,
      elapsedMs: g.elapsed_ms,
      runningSince: g.running_since,
      ended: g.ended_at !== null,
      stays: g.stays,
      events,
      players: g.game_players
        .map((p) => ({
          athleteId: p.athlete_id,
          name: p.athlete.name,
          team: p.team_no,
          isGoalkeeper: p.is_goalkeeper,
          isOut: p.is_out,
        }))
        .sort((a, b) => Number(a.isGoalkeeper) - Number(b.isGoalkeeper) || a.name.localeCompare(b.name)),
    };
  });
}

/** Modelo de regras da pelada, copiado para cada dia novo. */
export async function getRules(groupId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("group_rules").select("*").eq("group_id", groupId).maybeSingle();
  if (error) fail("as regras", error);
  return {
    durationMin: data?.duration_min ?? 10,
    firstDurationMin: data?.first_duration_min ?? null,
    goalLimit: data?.goal_limit ?? 2,
    firstGoalLimit: data?.first_goal_limit ?? 3,
    tieRule: (data?.tie_rule ?? "choose") as TieRule,
    goalkeeperMode: (data?.goalkeeper_mode ?? "fixed") as GoalkeeperMode,
  };
}

export const votingIsOpen = (p: { status: string; voting_closes_at: string | null }) =>
  p.status === "closed" && !!p.voting_closes_at && new Date(p.voting_closes_at) > new Date();
