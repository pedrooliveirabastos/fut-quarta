import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResumoAtleta } from "@/components/resumo-atleta";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { requireUser } from "@/lib/auth/session";
import { formatDayShort, today } from "@/lib/datetime";
import { getSummary, type Funcao } from "@/lib/jornada/estatisticas";
import { parsePeriod, periodRange } from "@/lib/jornada/periods";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Atleta" };

export default async function AthletePage({ params, searchParams }: PageProps<"/estatisticas/[athleteId]">) {
  await requireUser();
  const { athleteId } = await params;
  if (!uuidSchema.safeParse(athleteId).success) notFound();
  const query = await searchParams;
  const period = parsePeriod(typeof query.periodo === "string" ? query.periodo : "geral");
  const funcao: Funcao = query.funcao === "goleiro" ? "goleiro" : "linha";
  const dayId = uuidSchema.safeParse(query.dia).data;
  const supabase = await createClient();

  // o RLS só entrega atletas das peladas que eu vejo
  const [athlete, day] = await Promise.all([
    supabase.from("athletes").select("name, group_id, group:groups!inner(name)").eq("id", athleteId).maybeSingle(),
    dayId ? supabase.from("peladas").select("day").eq("id", dayId).maybeSingle() : null,
  ]);
  const error = athlete.error ?? day?.error;
  if (error) throw new Error("Falha ao carregar o atleta", { cause: error });
  if (!athlete.data) notFound();

  const range = periodRange(period, today());
  const summary = await getSummary(
    [{ groupId: athlete.data.group_id, athleteId }],
    day?.data ? { dayId } : { from: range.from, to: range.to },
  );
  const shown: Funcao = summary.everGoalkeeper ? funcao : "linha";
  const own = (f: Funcao) => {
    const p = new URLSearchParams({ periodo: period });
    if (day?.data) p.set("dia", dayId!);
    if (f === "goleiro") p.set("funcao", f);
    return `/estatisticas/${athleteId}?${p}`;
  };
  const back = new URLSearchParams({ aba: "peladas", pelada: athlete.data.group_id, periodo: period });
  if (day?.data) back.set("dia", dayId!);
  if (shown === "goleiro") back.set("funcao", shown);

  return (
    <>
      <TopoPagina titulo={athlete.data.name} voltar={{ href: `/estatisticas?${back}`, label: "Estatísticas" }}>
        <p className="tipo-texto">
          {athlete.data.group.name}, {day?.data ? formatDayShort(day.data.day) : range.label}
        </p>
      </TopoPagina>
      <Conteudo>
        <ResumoAtleta summary={summary} funcao={shown} hrefFuncao={own} />
      </Conteudo>
    </>
  );
}
