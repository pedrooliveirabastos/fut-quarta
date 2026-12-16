import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { AthleteCard } from "@/components/athlete-card";
import { chipClass } from "@/components/chip";
import { FiltroSelect } from "@/components/filtro-select";
import { FuncaoToggle } from "@/components/funcao-toggle";
import type { NomeIcone } from "@/components/icone";
import { ResumoAtleta } from "@/components/resumo-atleta";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { buttonClass, campoClass, cx } from "@/components/ui";
import { PaginacaoRodape } from "@/components/paginacao-rodape";
import { requireUser, type SessionContext } from "@/lib/auth/session";
import { formatDayShort, today } from "@/lib/datetime";
import { getSummary, type Funcao } from "@/lib/jornada/estatisticas";
import { parsePeriod, PERIODS, periodRange, winRate } from "@/lib/jornada/periods";
import { PAGE_SIZE, pageNumber } from "@/lib/paginacao";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Estatísticas" };

const MIN_GAMES = 5;

/** Números do atleta na função escolhida (linha ou goleiro). */
type Row = {
  id: string;
  name: string;
  games: number;
  wins: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  penaltySaves: number;
  days: number;
  eligible: number;
  mvp: number;
  bagre: number;
};

type Metric = {
  key: string;
  label: string;
  icon: NomeIcone;
  value: (r: Row) => number;
  percent?: boolean;
  /** Quem tem zero não aparece. */
  onlyAboveZero?: boolean;
};

const FIELD_METRICS: Metric[] = [
  { key: "gols", label: "Gols", icon: "gol", value: (r) => r.goals, onlyAboveZero: true },
  { key: "assistencias", label: "Assistências", icon: "assistencia", value: (r) => r.assists, onlyAboveZero: true },
  { key: "mvp", label: "MVP", icon: "mvp", value: (r) => r.mvp, onlyAboveZero: true },
  { key: "bagre", label: "Bagre", icon: "bagre", value: (r) => r.bagre, onlyAboveZero: true },
  { key: "frequencia", label: "Frequência", icon: "assiduo", value: (r) => winRate(r.days, r.eligible), percent: true },
  { key: "vitorias", label: "Vitórias", icon: "vitoria", value: (r) => r.wins },
  { key: "aproveitamento", label: "Aproveitamento", icon: "vitoria", value: (r) => winRate(r.wins, r.games), percent: true },
];

const GOALKEEPER_METRICS: Metric[] = [
  { key: "semgol", label: "Sem sofrer gol", icon: "muralha", value: (r) => r.cleanSheets, onlyAboveZero: true },
  { key: "penaltis", label: "Pênaltis pegos", icon: "penalti", value: (r) => r.penaltySaves, onlyAboveZero: true },
  { key: "vitorias", label: "Vitórias", icon: "vitoria", value: (r) => r.wins },
  { key: "aproveitamento", label: "Aproveitamento", icon: "vitoria", value: (r) => winRate(r.wins, r.games), percent: true },
];

const metricsOf = (funcao: Funcao) => (funcao === "goleiro" ? GOALKEEPER_METRICS : FIELD_METRICS);

type Filters = { aba: "minhas" | "peladas"; funcao: Funcao; pelada?: string; dia?: string; periodo: string; ordem: string };

/** Endereço da tela com os filtros; o que está no padrão fica de fora. */
function hrefFor(f: Filters, page?: number, q?: string) {
  const p = new URLSearchParams();
  if (f.aba === "peladas") p.set("aba", f.aba);
  if (f.pelada) p.set("pelada", f.pelada);
  if (f.dia) p.set("dia", f.dia);
  if (f.periodo !== "geral") p.set("periodo", f.periodo);
  if (f.funcao === "goleiro") p.set("funcao", f.funcao);
  if (f.aba === "peladas" && f.ordem !== metricsOf(f.funcao)[0].key) p.set("ordem", f.ordem);
  if (q) p.set("q", q);
  if (page && page > 1) p.set("p", String(page));
  const query = p.toString();
  return query ? `/estatisticas?${query}` : "/estatisticas";
}

// busca sem acento e sem diferenciar maiúscula
const key = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const text = (value: unknown) => (typeof value === "string" ? value : undefined);

export default async function StatsPage({ searchParams }: PageProps<"/estatisticas">) {
  const session = await requireUser();
  const query = await searchParams;
  const supabase = await createClient();

  const [memberships, athletes] = await Promise.all([
    supabase.from("group_members").select("group:groups!inner(id, name)").eq("user_id", session.userId),
    supabase.from("athletes").select("id, group_id").eq("user_id", session.userId),
  ]);
  const failed = memberships.error ?? athletes.error;
  if (failed) throw new Error("Falha ao carregar as suas peladas", { cause: failed });

  const groups = memberships.data!.map((m) => m.group).sort((a, b) => a.name.localeCompare(b.name));
  const athleteIn = new Map(athletes.data!.map((a) => [a.group_id, a.id]));

  const aba = query.aba === "peladas" ? "peladas" : "minhas";
  const chosen = groups.find((g) => g.id === query.pelada);
  // com uma pelada só não há o que escolher: o filtro some
  const several = groups.length > 1;
  // o ranking é sempre de uma pelada; em "minhas", vazio = todas
  const group = chosen ?? (aba === "peladas" || !several ? groups[0] : undefined);
  const athleteId = group && athleteIn.get(group.id);

  // dias de fut da pelada escolhida em que eu fui
  let days: { id: string; day: string }[] = [];
  if (athleteId) {
    const { data, error } = await supabase
      .from("pelada_players")
      .select("pelada:peladas!inner(id, day)")
      .eq("athlete_id", athleteId)
      .lte("pelada.day", today());
    if (error) throw new Error("Falha ao carregar os dias de fut", { cause: error });
    days = data.map((d) => d.pelada).sort((a, b) => b.day.localeCompare(a.day));
  }
  const day = days.find((d) => d.id === query.dia);

  const funcao: Funcao = query.funcao === "goleiro" ? "goleiro" : "linha";
  const metrics = metricsOf(funcao);
  const metric = metrics.find((m) => m.key === query.ordem) ?? metrics[0];
  const period = parsePeriod(text(query.periodo) ?? "geral");
  const filters: Filters = { aba, funcao, pelada: chosen?.id, dia: day?.id, periodo: period, ordem: metric.key };
  const range = periodRange(period, today());
  const cut = day ? { dayId: day.id } : { from: range.from, to: range.to };

  const tabClass = (active: boolean) =>
    cx("tipo-texto flex min-h-14 flex-1 items-center justify-center border-b-[3px] font-semibold", active ? "border-musgo" : "border-divisoria text-texto-apoio");
  const periodLabel = day ? formatDayShort(day.day) : PERIODS.find((p) => p.key === period)!.label;

  return (
    <>
      <TopoPagina titulo="Estatísticas" />
      <nav aria-label="Estatísticas" className="mx-auto flex w-full max-w-[480px]">
        <Link href={hrefFor({ ...filters, aba: "minhas" })} aria-current={aba === "minhas" ? "page" : undefined} className={tabClass(aba === "minhas")}>
          Minhas
        </Link>
        <Link href={hrefFor({ ...filters, aba: "peladas" })} aria-current={aba === "peladas" ? "page" : undefined} className={tabClass(aba === "peladas")}>
          Das peladas
        </Link>
      </nav>
      <Conteudo>
        {groups.length === 0 ? (
          <p className="tipo-texto text-texto-apoio">Você ainda não está em nenhuma pelada.</p>
        ) : (
          <>
            <div className="relative grid grid-cols-2 gap-3">
              {several && (
                <FiltroSelect
                  label="Pelada"
                  value={group?.id ?? ""}
                  options={[
                    ...(aba === "minhas" ? [{ value: "", label: "Todas", href: hrefFor({ ...filters, pelada: undefined, dia: undefined }) }] : []),
                    ...groups.map((g) => ({ value: g.id, label: g.name, href: hrefFor({ ...filters, pelada: g.id, dia: undefined }) })),
                  ]}
                />
              )}
              {group && (
                <FiltroSelect
                  label="Dia de fut"
                  value={day?.id ?? ""}
                  options={[
                    { value: "", label: "Todos", href: hrefFor({ ...filters, pelada: group.id, dia: undefined }) },
                    ...days.map((d) => ({ value: d.id, label: formatDayShort(d.day), href: hrefFor({ ...filters, pelada: group.id, dia: d.id }) })),
                  ]}
                />
              )}

              {/* Ao lado do outro filtro; com pelada e dia na grade, desce para a linha de baixo.
                  A key fecha o painel depois de escolher. */}
              <details key={hrefFor(filters)} className={cx("min-w-0", several && group && "col-span-2")}>
                <summary className="tipo-apoio flex cursor-pointer list-none flex-col gap-1.5 font-medium">
                  Filtros
                  <span className={cx(campoClass, "flex items-center justify-between gap-2 border-texto-apoio")}>
                    <span className="truncate">{[periodLabel, aba === "peladas" && metric.label].filter(Boolean).join(", ")}</span>
                    <svg viewBox="0 0 20 12" className="h-2 w-3 shrink-0 text-musgo" aria-hidden>
                      <path d="M2 2L10 10L18 2" fill="none" stroke="currentColor" strokeWidth="3" />
                    </svg>
                  </span>
                </summary>
                {/* abre por cima do conteúdo, na largura toda */}
                <div className="absolute inset-x-0 top-full z-10 mt-2 flex flex-col gap-4 rounded-2xl border-2 border-musgo bg-branco p-4">
                  <FilterGroup title="Período">
                    {day ? (
                      <p className="tipo-apoio text-texto-apoio">Mostrando um dia de fut. Volte o dia para “Todos” para escolher o período.</p>
                    ) : (
                      PERIODS.map((p) => (
                        <Link key={p.key} href={hrefFor({ ...filters, periodo: p.key })} scroll={false} aria-current={p.key === period ? "true" : undefined} className={chipClass(p.key === period)}>
                          {p.label}
                        </Link>
                      ))
                    )}
                  </FilterGroup>
                  {aba === "peladas" && (
                    <FilterGroup title="Mostrar">
                      {metrics.map((m) => (
                        <Link key={m.key} href={hrefFor({ ...filters, ordem: m.key })} scroll={false} aria-current={m.key === metric.key ? "true" : undefined} className={chipClass(m.key === metric.key)}>
                          {m.label}
                        </Link>
                      ))}
                    </FilterGroup>
                  )}
                </div>
              </details>
            </div>

            {aba === "minhas" ? (
              <Mine
                entries={(group ? [group] : groups).flatMap((g) => {
                  const id = athleteIn.get(g.id);
                  return id ? [{ groupId: g.id, athleteId: id }] : [];
                })}
                cut={cut}
                funcao={funcao}
                hrefFuncao={(f) => hrefFor({ ...filters, funcao: f, ordem: metricsOf(f)[0].key })}
              />
            ) : (
              <Ranking
                session={session}
                groupId={group!.id}
                cut={cut}
                metric={metric}
                funcao={funcao}
                hrefFuncao={(f) => hrefFor({ ...filters, funcao: f, ordem: metricsOf(f)[0].key })}
                page={query.p}
                q={text(query.q)?.trim().slice(0, 40) ?? ""}
                // a busca leva junto os filtros de hoje
                hidden={[...new URL(hrefFor(filters), "http://x").searchParams.entries()]}
                hrefPage={(n, q) => hrefFor(filters, n, q)}
                period={period}
              />
            )}
          </>
        )}
      </Conteudo>
    </>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={title}>
      <p className="tipo-apoio mb-2 font-medium">{title}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

type Cut = { dayId?: string; from?: string; to?: string };

async function Mine({
  entries,
  cut,
  funcao,
  hrefFuncao,
}: {
  entries: { groupId: string; athleteId: string }[];
  cut: Cut;
  funcao: Funcao;
  hrefFuncao: (funcao: Funcao) => string;
}) {
  const summary = await getSummary(entries, cut);
  // quem nunca foi goleiro não tem o que ver como goleiro
  return <ResumoAtleta summary={summary} funcao={summary.everGoalkeeper ? funcao : "linha"} hrefFuncao={hrefFuncao} />;
}

async function Ranking({
  session,
  groupId,
  cut,
  metric,
  funcao,
  hrefFuncao,
  page: pageParam,
  q,
  hidden,
  hrefPage,
  period,
}: {
  session: SessionContext;
  groupId: string;
  cut: Cut;
  metric: Metric;
  funcao: Funcao;
  hrefFuncao: (funcao: Funcao) => string;
  page: unknown;
  q: string;
  hidden: [string, string][];
  hrefPage: (page: number, q?: string) => string;
  period: string;
}) {
  const supabase = await createClient();
  const args = { p_group_id: groupId, p_from: cut.from, p_to: cut.to, p_pelada_id: cut.dayId };
  const [athletes, stats, days, awards] = await Promise.all([
    supabase.from("athletes").select("id, name, user_id").eq("group_id", groupId),
    supabase.rpc("athlete_stats", args),
    supabase.rpc("athlete_days", args),
    supabase.rpc("awards", args),
  ]);
  const error = athletes.error ?? stats.error ?? days.error ?? awards.error;
  if (error) throw new Error("Falha ao carregar o ranking", { cause: error });

  const statsOf = new Map(stats.data!.map((s) => [s.athlete_id, s]));
  const daysOf = new Map(days.data!.map((d) => [d.athlete_id, d]));
  const awardCount = (id: string, award: string) => awards.data!.filter((a) => a.athlete_id === id && a.award === award).length;

  const byRate = metric.key === "aproveitamento";
  const ranking = athletes
    .data!.map((a): Row & { userId: string | null } => {
      const s = statsOf.get(a.id);
      const d = daysOf.get(a.id);
      return {
        id: a.id,
        userId: a.user_id,
        name: a.name,
        games: (funcao === "goleiro" ? s?.gk_games : s?.field_games) ?? 0,
        wins: (funcao === "goleiro" ? s?.gk_wins : s?.wins) ?? 0,
        goals: (funcao === "goleiro" ? s?.gk_goals : s?.field_goals) ?? 0,
        assists: (funcao === "goleiro" ? s?.gk_assists : s?.field_assists) ?? 0,
        cleanSheets: funcao === "goleiro" ? (s?.clean_sheets ?? 0) : 0,
        penaltySaves: funcao === "goleiro" ? (s?.penalty_saves ?? 0) : 0,
        days: d?.days ?? 0,
        eligible: d?.eligible_days ?? 0,
        mvp: awardCount(a.id, "mvp"),
        bagre: awardCount(a.id, "bagre"),
      };
    })
    .filter((r) => {
      if (metric.onlyAboveZero) return metric.value(r) > 0;
      if (byRate) return r.games >= MIN_GAMES;
      if (metric.key === "frequencia") return r.days > 0;
      return r.games > 0;
    })
    .sort((a, b) => metric.value(b) - metric.value(a) || b.games - a.games || a.name.localeCompare(b.name));

  const detail = (r: Row) =>
    metric.key === "frequencia"
      ? `${r.days} de ${r.eligible} ${r.eligible === 1 ? "dia" : "dias"}`
      : `${r.games} ${r.games === 1 ? "partida" : "partidas"}, ${r.days} ${r.days === 1 ? "dia" : "dias"}`;
  // a posição é a do ranking inteiro, mesmo quando a busca mostra só alguns
  const term = key(q);
  const listed = ranking
    .map((r, i) => ({ ...r, position: i + 1 }))
    .filter((r) => !term || key(r.name).includes(term));
  const page = pageNumber(pageParam, listed.length, PAGE_SIZE);
  const offset = (page - 1) * PAGE_SIZE;
  const detailQuery = new URLSearchParams({ periodo: period, ...(cut.dayId ? { dia: cut.dayId } : {}), ...(funcao === "goleiro" ? { funcao } : {}) });

  return (
    <>
      <FuncaoToggle funcao={funcao} href={hrefFuncao} />
      {byRate && (
        <p className="tipo-apoio text-texto-apoio">
          Entra quem jogou pelo menos {MIN_GAMES} partidas {funcao === "goleiro" ? "de goleiro" : "na linha"}.
        </p>
      )}
      <Form action="/estatisticas" scroll={false} replace className="flex gap-2">
        {hidden.map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <input
          type="search"
          name="q"
          defaultValue={q}
          aria-label="Buscar atleta por nome"
          placeholder="Buscar atleta"
          className={cx(campoClass, "min-w-0 flex-1 border-texto-apoio")}
        />
        <button type="submit" className={buttonClass("compact")}>
          Buscar
        </button>
      </Form>
      {listed.length === 0 ? (
        <p className="tipo-texto text-texto-apoio">{ranking.length === 0 ? "Ninguém para mostrar com esses filtros." : "Ninguém com esse nome nesse ranking."}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {listed.slice(offset, offset + PAGE_SIZE).map((r) => (
            <li key={r.id}>
              <Link href={`/estatisticas/${r.id}?${detailQuery}`} className="block">
                <AthleteCard
                  position={r.position}
                  name={r.userId === session.userId ? `${r.name} (você)` : r.name}
                  detail={detail(r)}
                  icon={metric.icon}
                  iconLabel={metric.label}
                  value={metric.percent ? `${metric.value(r)}%` : metric.value(r)}
                />
              </Link>
            </li>
          ))}
        </ol>
      )}
      <PaginacaoRodape total={listed.length} page={page} size={PAGE_SIZE} href={(n) => hrefPage(n, q)} singular="atleta" plural="atletas" comAbas />
    </>
  );
}
