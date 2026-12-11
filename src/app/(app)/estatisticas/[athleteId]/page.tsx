import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Icone, type NomeIcone } from "@/components/icone";
import { Conteudo, Voltar } from "@/components/topo-campo";
import { cx } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { today } from "@/lib/datetime";
import { parsePeriod, periodRange, winRate } from "@/lib/jornada/periods";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Atleta" };

const AWARDS: { key: string; label: string; icon: NomeIcone }[] = [
  { key: "mvp", label: "MVP", icon: "mvp" },
  { key: "artilheiro", label: "Artilheiro", icon: "artilheiro" },
  { key: "garcom", label: "Garçom", icon: "garcom" },
  { key: "bagre", label: "Bagre", icon: "bagre" },
];

const RESULTS = {
  V: { label: "Vitória", className: "bg-musgo text-branco" },
  E: { label: "Empate", className: "bg-divisoria" },
  D: { label: "Derrota", className: "border-2 border-quase-preto" },
};

export default async function AthletePage({ params, searchParams }: PageProps<"/estatisticas/[athleteId]">) {
  const session = await requireUser();
  const { athleteId } = await params;
  if (!uuidSchema.safeParse(athleteId).success) notFound();
  const period = parsePeriod((await searchParams).periodo);
  const { from, to, label } = periodRange(period, today());
  const supabase = await createClient();

  let recent = supabase
    .from("games")
    .select("team_a, team_b, game_events(kind, team_no), game_players!inner(athlete_id, team_no, is_goalkeeper), peladas!inner(day)")
    .eq("game_players.athlete_id", athleteId)
    .eq("game_players.is_goalkeeper", false)
    .not("ended_at", "is", null)
    .order("ended_at", { ascending: false })
    .limit(5);
  if (from && to) recent = recent.gte("peladas.day", from).lte("peladas.day", to);

  const [athlete, stats, awards, games] = await Promise.all([
    supabase.from("athletes").select("name, is_guest").eq("id", athleteId).eq("group_id", session.groupId).maybeSingle(),
    supabase.rpc("athlete_stats", { p_group_id: session.groupId, p_from: from, p_to: to }),
    supabase.rpc("awards", { p_group_id: session.groupId, p_from: from, p_to: to }),
    recent,
  ]);
  const error = athlete.error ?? stats.error ?? awards.error ?? games.error;
  if (error) throw new Error("Falha ao carregar o atleta", { cause: error });
  if (!athlete.data) notFound();

  const s = stats.data!.find((x) => x.athlete_id === athleteId);
  const prizes = AWARDS.map((a) => ({
    ...a,
    count: awards.data!.filter((w) => w.athlete_id === athleteId && w.award === a.key).length,
  })).filter((a) => a.count > 0);

  const lastResults = games.data!
    .map((g) => {
      const mine = g.game_players[0].team_no;
      const goals = (team: number) => g.game_events.filter((e) => e.team_no === team && e.kind !== "penalty_save").length;
      const diff = goals(mine) - goals(mine === g.team_a ? g.team_b : g.team_a);
      return diff > 0 ? "V" : diff < 0 ? "D" : "E";
    })
    .reverse(); // da mais antiga para a mais nova

  const cards: { icon: NomeIcone; label: string; value: number }[] = [
    { icon: "jogos", label: "Partidas", value: s?.games ?? 0 },
    { icon: "vitoria", label: "Vitórias", value: s?.wins ?? 0 },
    { icon: "empate", label: "Empates", value: s?.draws ?? 0 },
    { icon: "derrota", label: "Derrotas", value: s?.losses ?? 0 },
    { icon: "gol", label: "Gols", value: s?.goals ?? 0 },
    { icon: "assistencia", label: "Assist.", value: s?.assists ?? 0 },
    ...(s && s.games > s.field_games
      ? [
          { icon: "muralha" as const, label: "Sem sofrer gol", value: s.clean_sheets },
          { icon: "penalti" as const, label: "Pênaltis pegos", value: s.penalty_saves },
        ]
      : []),
  ];

  return (
    <>
      <div className="sobre-musgo bg-musgo pt-safe text-branco">
        <div className="mx-auto w-full max-w-[480px] px-tela pt-4 pb-20">
          <Voltar href={`/estatisticas?periodo=${period}`} label="Estatísticas" />
          <h1 className="tipo-abertura mt-8 break-words">{athlete.data.name}</h1>
          <p className="tipo-texto">
            {label}
            {athlete.data.is_guest && ", convidado"}
          </p>
        </div>
        <div className="h-[22px] bg-musgo-claro" />
      </div>
      <Conteudo>
        <p className="relative mx-auto -mt-22 flex size-36 flex-col items-center justify-center rounded-full bg-folha">
          <span className="tipo-abertura">{winRate(s?.wins ?? 0, s?.field_games ?? 0)}%</span>
          <span className="text-xs">aproveitamento</span>
        </p>
        <ul className="grid grid-cols-3 gap-2">
          {cards.map((c) => (
            <li key={c.label} className="flex flex-col gap-2 rounded-2xl border-2 border-divisoria p-3">
              <span className="text-musgo">
                <Icone nome={c.icon} />
              </span>
              <span className="tipo-time">{c.value}</span>
              <span className="tipo-apoio text-texto-apoio">{c.label}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <h2 className="tipo-texto font-semibold">Prêmios</h2>
          {prizes.length === 0 && <span className="tipo-apoio text-texto-apoio">Nenhum neste período.</span>}
          {prizes.map((p) => (
            <span key={p.key} className="tipo-texto flex items-center gap-2">
              <span className="text-musgo">
                <Icone nome={p.icon} />
              </span>
              {p.label} x{p.count}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 pb-8">
          <h2 className="tipo-texto mr-2 font-semibold">Últimos</h2>
          {lastResults.length === 0 && <span className="tipo-apoio text-texto-apoio">Nenhuma partida.</span>}
          {lastResults.map((r, i) => (
            <span key={i} className={cx("tipo-botao flex size-9 items-center justify-center rounded-full", RESULTS[r].className)}>
              <span aria-hidden>{r}</span>
              <span className="sr-only">{RESULTS[r].label}</span>
            </span>
          ))}
        </div>
      </Conteudo>
    </>
  );
}
