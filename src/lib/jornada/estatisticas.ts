import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Awards = { mvp: number; artilheiro: number; garcom: number; bagre: number };
export type Result = "V" | "E" | "D";

/** Números de uma função: na linha ou no gol. */
export type Role = {
  games: number;
  wins: number;
  draws: number;
  losses: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  penaltySaves: number;
  /** Últimas partidas nessa função, da mais antiga para a mais nova. */
  results: Result[];
};

export type Funcao = "linha" | "goleiro";

export type Summary = {
  field: Role;
  goalkeeper: Role;
  /** Já foi goleiro alguma vez, em qualquer pelada e período. */
  everGoalkeeper: boolean;
  days: number;
  eligibleDays: number;
  awards: Awards;
};

const emptyRole = (): Role => ({ games: 0, wins: 0, draws: 0, losses: 0, goals: 0, assists: 0, cleanSheets: 0, penaltySaves: 0, results: [] });

/** Recorte: um dia de fut OU um intervalo de datas (nenhum = tudo). */
export type Cut = { dayId?: string; from?: string; to?: string };

/** Soma os números de um jogador, que tem um "atleta" em cada pelada. */
export async function getSummary(entries: { groupId: string; athleteId: string }[], cut: Cut): Promise<Summary> {
  const supabase = await createClient();
  const total: Summary = {
    field: emptyRole(),
    goalkeeper: emptyRole(),
    everGoalkeeper: false,
    days: 0,
    eligibleDays: 0,
    awards: { mvp: 0, artilheiro: 0, garcom: 0, bagre: 0 },
  };
  if (entries.length === 0) return total;
  const athleteIds = entries.map((e) => e.athleteId);

  const [perGroup, ever, field, goalkeeper] = await Promise.all([
    Promise.all(
      entries.map(async ({ groupId, athleteId }) => {
        const args = { p_group_id: groupId, p_from: cut.from, p_to: cut.to, p_pelada_id: cut.dayId };
        const [stats, days, awards] = await Promise.all([
          supabase.rpc("athlete_stats", args),
          supabase.rpc("athlete_days", args),
          supabase.rpc("awards", args),
        ]);
        const error = stats.error ?? days.error ?? awards.error;
        if (error) throw new Error("Falha ao carregar as estatísticas", { cause: error });
        return {
          stats: stats.data!.find((s) => s.athlete_id === athleteId),
          days: days.data!.find((d) => d.athlete_id === athleteId),
          awards: awards.data!.filter((a) => a.athlete_id === athleteId),
        };
      }),
    ),
    supabase.from("game_players").select("game_id").in("athlete_id", athleteIds).eq("is_goalkeeper", true).limit(1),
    recentResults(athleteIds, false, cut),
    recentResults(athleteIds, true, cut),
  ]);
  if (ever.error) throw new Error("Falha ao carregar as estatísticas", { cause: ever.error });
  total.everGoalkeeper = ever.data.length > 0;
  total.field.results = field;
  total.goalkeeper.results = goalkeeper;

  for (const { stats: s, days: d, awards } of perGroup) {
    if (s) {
      const f = total.field;
      f.games += s.field_games;
      f.wins += s.wins;
      f.draws += s.draws;
      f.losses += s.losses;
      f.goals += s.field_goals;
      f.assists += s.field_assists;
      const g = total.goalkeeper;
      g.games += s.gk_games;
      g.wins += s.gk_wins;
      g.draws += s.gk_draws;
      g.losses += s.gk_losses;
      g.goals += s.gk_goals;
      g.assists += s.gk_assists;
      g.cleanSheets += s.clean_sheets;
      g.penaltySaves += s.penalty_saves;
    }
    total.days += d?.days ?? 0;
    total.eligibleDays += d?.eligible_days ?? 0;
    for (const a of awards) total.awards[a.award as keyof Awards] += 1;
  }
  return total;
}

/** Últimas 5 partidas na função, do mais antigo para o mais novo. */
async function recentResults(athleteIds: string[], goalkeeper: boolean, cut: Cut): Promise<Result[]> {
  const supabase = await createClient();
  let recent = supabase
    .from("games")
    .select("team_a, team_b, game_events(kind, team_no), game_players!inner(athlete_id, team_no, is_goalkeeper), peladas!inner(day)")
    .in("game_players.athlete_id", athleteIds)
    .eq("game_players.is_goalkeeper", goalkeeper)
    .not("ended_at", "is", null)
    .order("ended_at", { ascending: false })
    .limit(5);
  if (cut.dayId) recent = recent.eq("pelada_id", cut.dayId);
  if (cut.from && cut.to) recent = recent.gte("peladas.day", cut.from).lte("peladas.day", cut.to);
  const games = await recent;
  if (games.error) throw new Error("Falha ao carregar os últimos jogos", { cause: games.error });

  return games.data
    .map((g): Result => {
      const mine = g.game_players[0].team_no;
      const goals = (team: number) => g.game_events.filter((e) => e.team_no === team && e.kind !== "penalty_save").length;
      const diff = goals(mine) - goals(mine === g.team_a ? g.team_b : g.team_a);
      return diff > 0 ? "V" : diff < 0 ? "D" : "E";
    })
    .reverse();
}
