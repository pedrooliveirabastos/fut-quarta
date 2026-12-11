import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { chipClass } from "@/components/chip";
import { ConfirmButton } from "@/components/confirm-button";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { formatDayMonth } from "@/lib/datetime";
import { renderId } from "@/lib/render-id";
import type { Present } from "@/lib/jornada/data";
import { deletePeladaAction } from "./actions";
import { StartButton } from "./start-button";
import { TeamBuilder } from "./team-builder";
import { TeamPreview } from "./team-preview";

/** Tela "Antes do jogo": presença e times. */
export async function BeforeGame({
  peladaId,
  day,
  teamCount,
  presence,
  isAdmin,
}: {
  peladaId: string;
  day: string;
  teamCount: number;
  presence: Present[];
  isAdmin: boolean;
}) {
  return (
    <>
      <TopoPagina titulo={`Pelada de ${formatDayMonth(day)}`} voltar={{ href: "/", label: "Peladas" }} />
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
              <Link href={`/peladas/${peladaId}/presenca`} className="tipo-texto flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4">
                Editar lista
              </Link>
            )}
          </div>
          <ul className="mt-3 flex flex-wrap gap-2">
            {presence.map((p) => (
              <li key={p.athleteId} className={chipClass()}>
                {p.name}
                {p.isGoalkeeper && <span className="text-texto-apoio">goleiro</span>}
              </li>
            ))}
          </ul>
        </section>

        {isAdmin ? (
          <>
            <TeamBuilder peladaId={peladaId} teamCount={teamCount} presence={presence} />
            <StartButton peladaId={peladaId} label="Começar" />
            <div className="pb-8">
              <ConfirmButton
                label="Excluir pelada"
                warning="A pelada e a lista de presença serão apagadas."
                confirmLabel="Excluir"
                action={deletePeladaAction.bind(null, peladaId)}
              />
            </div>
          </>
        ) : (
          <>
            <AutoRefresh peladaId={peladaId} renderId={await renderId()} seconds={15} />
            {presence.some((p) => p.team !== null) && <TeamPreview presence={presence} teamCount={teamCount} />}
          </>
        )}
      </Conteudo>
    </>
  );
}
