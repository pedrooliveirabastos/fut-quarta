import type { Metadata } from "next";
import Link from "next/link";
import { AthleteCard } from "@/components/athlete-card";
import type { NomeIcone } from "@/components/icone";
import { Conteudo, MeioCampo } from "@/components/topo-campo";
import { cx } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { today } from "@/lib/datetime";
import { parsePeriod, PERIODS, periodRange, winRate } from "@/lib/jornada/periods";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Estatísticas" };

const MIN_GAMES = 5;

type Stat = { days: number; goals: number; assists: number; wins: number; field_games: number };

const ORDERS: { key: string; label: string; icon: NomeIcone; value: (s: Stat) => number }[] = [
  { key: "gols", label: "Gols", icon: "gol", value: (s) => s.goals },
  { key: "assistencias", label: "Assistências", icon: "assistencia", value: (s) => s.assists },
  { key: "frequencia", label: "Frequência", icon: "lista", value: (s) => s.days },
  { key: "vitorias", label: "Vitórias", icon: "vitoria", value: (s) => s.wins },
  { key: "aproveitamento", label: "Aproveitamento", icon: "vitoria", value: (s) => winRate(s.wins, s.field_games) },
];

export default async function StatsPage({ searchParams }: PageProps<"/estatisticas">) {
  const session = await requireUser();
  const query = await searchParams;
  const period = parsePeriod(query.periodo);
  const order = ORDERS.find((o) => o.key === query.ordem) ?? ORDERS[0];
  const { from, to, label } = periodRange(period, today());

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("athlete_stats", { p_group_id: session.groupId, p_from: from, p_to: to });
  if (error) throw new Error("Falha ao carregar as estatísticas", { cause: error });

  const byRate = order.key === "aproveitamento";
  const ranking = data
    .filter((s) => !s.is_guest && (!byRate || s.field_games >= MIN_GAMES))
    .sort((a, b) => order.value(b) - order.value(a) || b.games - a.games || a.name.localeCompare(b.name));

  return (
    <>
      <div className="sobre-musgo bg-musgo pt-safe text-branco">
        <div className="mx-auto w-full max-w-[480px] px-tela pt-6 pb-6">
          <h1 className="tipo-abertura">Estatísticas</h1>
          <nav aria-label="Período" className="mt-6 flex flex-wrap gap-1.5">
            {PERIODS.map((p) => (
              <Link
                key={p.key}
                href={`/estatisticas?periodo=${p.key}&ordem=${order.key}`}
                aria-current={p.key === period ? "page" : undefined}
                className={cx(
                  "inline-flex min-h-toque items-center rounded-full border-2 px-2.5 text-xs",
                  p.key === period ? "border-folha bg-folha text-quase-preto" : "border-branco",
                )}
              >
                {p.label}
              </Link>
            ))}
          </nav>
        </div>
        <MeioCampo />
      </div>
      <Conteudo>
        <div className="flex items-start justify-between gap-3">
          <p className="tipo-apoio flex min-h-toque items-center text-texto-apoio">{label}</p>
          {/* a key fecha o menu depois de escolher */}
          <details key={`${period}-${order.key}`} className="relative">
            <summary className="tipo-texto flex min-h-toque cursor-pointer list-none items-center gap-2 font-semibold">
              Ordenar: {order.label}
              <svg viewBox="0 0 20 12" className="h-2.5 w-4 text-musgo" aria-hidden>
                <path d="M2 2L10 10L18 2" fill="none" stroke="currentColor" strokeWidth="3" />
              </svg>
            </summary>
            <ul className="absolute right-0 z-10 w-52 rounded-2xl border-2 border-musgo bg-branco py-1">
              {ORDERS.map((o) => (
                <li key={o.key}>
                  <Link
                    href={`/estatisticas?periodo=${period}&ordem=${o.key}`}
                    className={cx("tipo-texto flex min-h-toque items-center px-4", o.key === order.key && "font-semibold")}
                  >
                    {o.label}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        </div>
        {byRate && <p className="tipo-apoio text-texto-apoio">Entra quem jogou pelo menos {MIN_GAMES} partidas na linha.</p>}
        {ranking.length === 0 ? (
          <p className="tipo-texto text-texto-apoio">Nenhum jogador com partidas neste período.</p>
        ) : (
          <ol className="flex flex-col gap-3 pb-6">
            {ranking.map((s, i) => (
              <li key={s.athlete_id}>
                <Link href={`/estatisticas/${s.athlete_id}?periodo=${period}`} className="block">
                  <AthleteCard
                    position={i + 1}
                    name={s.name}
                    detail={`${s.games} ${s.games === 1 ? "partida" : "partidas"}${s.field_games ? `, ${winRate(s.wins, s.field_games)}%` : ", goleiro"}`}
                    icon={order.icon}
                    iconLabel={order.label}
                    value={byRate ? `${order.value(s)}%` : order.value(s)}
                  />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </Conteudo>
    </>
  );
}
