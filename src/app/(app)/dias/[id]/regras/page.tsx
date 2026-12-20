import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { formatDayMonth } from "@/lib/datetime";
import { getGames, getPelada } from "@/lib/jornada/data";
import type { GoalkeeperMode, TieRule } from "@/lib/validation/schemas";
import { saveDayRulesAction } from "../../../actions";
import { RulesForm } from "../../../peladas/[id]/regras/rules-form";

export const metadata: Metadata = { title: "Regras do dia" };

/** Ajuste das regras só para este dia, antes da primeira partida. */
export default async function DayRulesPage({ params }: PageProps<"/dias/[id]/regras">) {
  const { id } = await params;
  const [{ session, pelada }, games] = await Promise.all([getPelada(id), getGames(id)]);
  if (!session.isAdmin || games.length > 0) redirect(`/dias/${id}`);

  return (
    <>
      <TopoPagina titulo="Regras do dia" voltar={{ href: `/dias/${id}`, label: "Dia" }}>
        <p className="tipo-apoio">Fut de {formatDayMonth(pelada.day)}</p>
      </TopoPagina>
      <Conteudo>
        <div className="flex flex-col pb-8">
          <RulesForm
            initial={{
              durationMin: pelada.duration_min,
              firstDurationMin: pelada.first_duration_min,
              goalLimit: pelada.goal_limit,
              firstGoalLimit: pelada.first_goal_limit,
              tieRule: pelada.tie_rule as TieRule,
              goalkeeperMode: pelada.goalkeeper_mode as GoalkeeperMode,
            }}
            save={saveDayRulesAction.bind(null, id)}
            note="Vale só para este dia e não muda depois que o jogo começa."
            afterSave={`/dias/${id}`}
          />
        </div>
      </Conteudo>
    </>
  );
}
