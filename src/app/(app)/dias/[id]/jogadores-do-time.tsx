"use client";

import { Chip } from "@/components/chip";
import { Colete, teamName } from "@/components/colete";
import { FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import type { Game, Present } from "@/lib/jornada/data";
import { SeletorDeCor } from "./seletor-de-cor";
import { addPlayerToGameAction, removePlayerFromGameAction, setPlayerOutAction } from "./actions";

const textButton = "tipo-apoio min-h-toque font-semibold text-musgo underline underline-offset-4 disabled:text-texto-apoio";

/**
 * Quem joga a partida por um time. Todo mundo vê a lista; o admin ajusta durante o jogo (ou na
 * correção, depois dele): quem entrou para completar o time, quem saiu e quem voltou. Quem consta
 * aqui ganha a partida e o resultado nas estatísticas, tenha feito gol ou não.
 */
export function JogadoresDoTime({
  peladaId,
  game,
  presence,
  team,
  isAdmin,
  onSubstitute,
}: {
  peladaId: string;
  game: Game;
  presence: Present[];
  team: number;
  isAdmin: boolean;
  /** Abre a substituição (sai um, entra outro); só no jogo ao vivo. */
  onSubstitute?: () => void;
}) {
  const { run, pending, error } = useAction();
  const mine = game.players.filter((p) => p.team === team).sort((a, b) => Number(b.isGoalkeeper) - Number(a.isGoalkeeper) || a.name.localeCompare(b.name));
  const inField = mine.filter((p) => !p.isOut);
  const left = mine.filter((p) => p.isOut);
  // quem não está em nenhum time desta partida pode entrar para completar
  const available = presence.filter((p) => !game.players.some((g) => g.athleteId === p.athleteId));

  return (
    <div className="flex flex-col gap-6">
      <section aria-label={`Em campo pelo ${teamName(team)}`}>
        <h2 className="tipo-tela mb-2 flex items-center gap-2">
          <Colete team={team} />
          {teamName(team)}
          <span className="tipo-apoio font-medium text-texto-apoio">
            {inField.length} em campo
          </span>
        </h2>
        {isAdmin && <SeletorDeCor peladaId={peladaId} team={team} />}
        {inField.length === 0 && <p className="tipo-apoio text-texto-apoio">Ninguém em campo.</p>}
        <ul className="divide-y divide-divisoria">
          {inField.map((p) => (
            <li key={p.athleteId} className="tipo-texto flex min-h-14 items-center gap-3 py-1">
              <span className="min-w-0 flex-1">
                {p.name}
                {p.isGoalkeeper && <span className="tipo-apoio ml-2 text-texto-apoio">goleiro</span>}
              </span>
              {isAdmin && !p.isGoalkeeper && (
                <>
                  <button type="button" disabled={pending} className={textButton} aria-label={`${p.name} saiu`} onClick={() => run(() => setPlayerOutAction(game.id, p.athleteId, true))}>
                    Saiu
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    className={textButton}
                    aria-label={`Tirar ${p.name} da partida`}
                    onClick={() => run(() => removePlayerFromGameAction(game.id, p.athleteId))}
                  >
                    Tirar
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>

      {left.length > 0 && (
        <section aria-label={`Saíram do ${teamName(team)}`}>
          <h3 className="tipo-texto mb-2 font-semibold">Saíram ({left.length})</h3>
          <p className="tipo-apoio mb-1 text-texto-apoio">Continuam contando a partida e o resultado.</p>
          <ul className="divide-y divide-divisoria">
            {left.map((p) => (
              <li key={p.athleteId} className="tipo-texto flex min-h-14 items-center gap-3 py-1">
                <span className="min-w-0 flex-1">{p.name}</span>
                {isAdmin && !p.isGoalkeeper && (
                  <button type="button" disabled={pending} className={textButton} aria-label={`${p.name} voltou`} onClick={() => run(() => setPlayerOutAction(game.id, p.athleteId, false))}>
                    Voltou
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {isAdmin && (
        <section aria-label="Completar o time">
          <h3 className="tipo-texto mb-1 font-semibold">Entrou para completar o {teamName(team)}</h3>
          <p className="tipo-apoio mb-3 text-texto-apoio">Entra sem tirar ninguém e ganha a partida e o resultado, mesmo sem fazer gol.</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={`Entra no ${teamName(team)}`}>
            {available.map((p) => (
              <Chip key={p.athleteId} disabled={pending} onClick={() => run(() => addPlayerToGameAction(game.id, team, p.athleteId))}>
                {p.name}
              </Chip>
            ))}
            {available.length === 0 && <p className="tipo-apoio text-texto-apoio">Todos da lista do dia já estão nesta partida.</p>}
          </div>
          {onSubstitute && (
            <button type="button" className={`${textButton} mt-3`} onClick={onSubstitute}>
              Substituir (sai um, entra outro)
            </button>
          )}
        </section>
      )}
      <FormMessage message={error} />
    </div>
  );
}
