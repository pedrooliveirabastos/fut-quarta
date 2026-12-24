import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { ConfirmButton } from "@/components/confirm-button";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { formatDayMonth } from "@/lib/datetime";
import { nextMatchup } from "@/lib/jornada/rotation";
import { renderId } from "@/lib/render-id";
import type { Present } from "@/lib/jornada/data";
import type { GoalkeeperMode, TieRule } from "@/lib/validation/schemas";
import { deletePeladaAction } from "./actions";
import { GoalkeeperSection } from "./goalkeeper-section";
import { PresenceChips } from "./presence-chips";
import { StartButton } from "./start-button";
import { TeamBuilder } from "./team-builder";
import { TeamPreview } from "./team-preview";
import { TierSection } from "./tier-section";

const TIE_TEXT: Record<TieRule, string> = {
  choose: "no empate escolhe quem fica",
  longest: "no empate sai quem está há mais tempo",
  both_out: "no empate os dois saem",
};

/** Tela "Antes do jogo": presença e times. */
export async function BeforeGame({
  pelada,
  group,
  presence,
  isAdmin,
}: {
  pelada: {
    id: string;
    day: string;
    team_count: number;
    duration_min: number;
    first_duration_min: number | null;
    goal_limit: number;
    first_goal_limit: number;
    tie_rule: string;
    goalkeeper_mode: string;
  };
  group: { id: string; name: string };
  presence: Present[];
  isAdmin: boolean;
}) {
  const { id: peladaId, day, team_count: teamCount } = pelada;
  const goalkeeperMode = pelada.goalkeeper_mode as GoalkeeperMode;
  return (
    <>
      <TopoPagina titulo={`Fut de ${formatDayMonth(day)}`} voltar={{ href: `/peladas/${group.id}`, label: group.name }} />
      <Conteudo>
        <section className="border-b border-divisoria pb-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="tipo-texto font-semibold">Presença</h2>
              <p className="tipo-apoio text-texto-apoio">
                {presence.length} {presence.length === 1 ? "confirmado" : "confirmados"}
              </p>
            </div>
            {isAdmin && (
              <Link href={`/dias/${peladaId}/presenca`} className="tipo-texto flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4">
                Editar lista
              </Link>
            )}
          </div>
          <PresenceChips players={presence.map((p) => ({ id: p.athleteId, name: p.name, userId: p.userId, avatarV: p.avatarV, isGoalkeeper: p.isGoalkeeper }))} />
        </section>

        <section className="border-b border-divisoria pb-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="tipo-texto font-semibold">Regras do dia</h2>
              <p className="tipo-apoio text-texto-apoio">
                {pelada.duration_min} min
                {pelada.first_duration_min !== null && ` (1ª partida: ${pelada.first_duration_min})`}, {pelada.goal_limit} gols (1ª partida:{" "}
                {pelada.first_goal_limit}), {TIE_TEXT[pelada.tie_rule as TieRule] ?? TIE_TEXT.choose}, {goalkeeperMode === "team" ? "goleiros acompanham o time" : "goleiros fixos nos lados"}
              </p>
            </div>
            {isAdmin && (
              <Link href={`/dias/${peladaId}/regras`} className="tipo-texto flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4">
                Ajustar
              </Link>
            )}
          </div>
        </section>

        {isAdmin ? (
          <>
            {goalkeeperMode === "fixed" && <GoalkeeperSection peladaId={peladaId} presence={presence} />}
            <TierSection peladaId={peladaId} presence={presence} />
            <TeamBuilder peladaId={peladaId} day={day} teamCount={teamCount} presence={presence} goalkeeperMode={goalkeeperMode} />
            <StartButton
              peladaId={peladaId}
              label="Começar"
              teamCount={teamCount}
              suggested={nextMatchup(teamCount, [])}
              sortearEntre={[...new Set(presence.flatMap((p) => (p.team === null || p.team > teamCount ? [] : [p.team])))].sort((a, b) => a - b)}
            />
            <div className="pb-8">
              <ConfirmButton
                label="Excluir dia"
                warning="O dia e a lista de presença serão apagadas."
                confirmLabel="Excluir"
                action={deletePeladaAction.bind(null, peladaId)}
              />
            </div>
          </>
        ) : (
          <>
            <AutoRefresh peladaId={peladaId} renderId={await renderId()} seconds={15} />
            {presence.some((p) => p.team !== null) && <TeamPreview presence={presence} teamCount={teamCount} goalkeeperMode={goalkeeperMode} />}
          </>
        )}
      </Conteudo>
    </>
  );
}
