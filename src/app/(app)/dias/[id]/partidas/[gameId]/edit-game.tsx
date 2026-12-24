"use client";

import { useState } from "react";
import { Chip } from "@/components/chip";
import { Colete, teamName } from "@/components/colete";
import { ConfirmButton } from "@/components/confirm-button";
import { Icone } from "@/components/icone";
import { FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import type { Game, Present } from "@/lib/jornada/data";
import { formatClock } from "@/lib/jornada/clock";
import { addGoalAction, deleteEventAction, deleteGameAction, updateGoalAction } from "../../actions";
import { GoalForm } from "../../goal-form";
import { JogadoresDoTime } from "../../jogadores-do-time";

export function EditGame({ peladaId, game, presence }: { peladaId: string; game: Game; presence: Present[] }) {
  const [adding, setAdding] = useState<number>();
  // lance em correção: só muda quem fez e a assistência (minuto, time e ordem ficam)
  const [editing, setEditing] = useState<Game["events"][number]>();
  const { run, pending, error } = useAction();
  const name = (id: string | null) => game.players.find((p) => p.athleteId === id)?.name ?? "";

  if (editing) {
    return (
      <GoalForm
        team={editing.team}
        players={game.players.filter((p) => p.team === editing.team).map((p) => ({ id: p.athleteId, name: p.name }))}
        others={presence.filter((p) => !game.players.some((g) => g.athleteId === p.athleteId)).map((p) => ({ id: p.athleteId, name: p.name }))}
        pending={pending}
        error={error}
        initial={{ scorerId: editing.athleteId, assistId: editing.assistId }}
        confirmLabel="Salvar correção"
        onCancel={() => setEditing(undefined)}
        onConfirm={(scorerId, assistId) =>
          run(
            () => updateGoalAction({ eventId: editing.id, scorerId, assistId }),
            () => setEditing(undefined),
          )
        }
      />
    );
  }

  if (adding) {
    return (
      <GoalForm
        team={adding}
        players={game.players.filter((p) => p.team === adding).map((p) => ({ id: p.athleteId, name: p.name }))}
        others={presence.filter((p) => !game.players.some((g) => g.athleteId === p.athleteId)).map((p) => ({ id: p.athleteId, name: p.name }))}
        pending={pending}
        error={error}
        onCancel={() => setAdding(undefined)}
        onConfirm={(scorerId, assistId) =>
          run(
            () => addGoalAction({ gameId: game.id, team: adding, scorerId, assistId, atMs: game.elapsedMs }),
            () => setAdding(undefined),
          )
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="tipo-tela mb-2">Lances</h2>
        {game.events.length === 0 && <p className="tipo-apoio text-texto-apoio">Nenhum lance registrado.</p>}
        <ul className="divide-y divide-divisoria">
          {game.events.map((e) => {
            const text =
              e.kind === "own_goal"
                ? "Gol contra"
                : e.kind === "penalty_save"
                  ? `Pênalti defendido por ${name(e.athleteId)}`
                  : `${name(e.athleteId)}${e.assistId ? `, assist. de ${name(e.assistId)}` : ""}`;
            return (
              <li key={e.id} className="tipo-texto flex min-h-14 items-center gap-3 py-2">
                <span className="text-musgo">
                  <Icone nome={e.kind === "penalty_save" ? "penalti" : "gol"} />
                </span>
                <span className="min-w-0 flex-1">
                  {text}
                  <span className="tipo-apoio block text-texto-apoio">
                    {teamName(e.team)}, {formatClock(e.atMs)}
                  </span>
                </span>
                {e.kind !== "penalty_save" && (
                  <button
                    type="button"
                    disabled={pending}
                    aria-label={`Editar: ${text}`}
                    className="min-h-toque font-semibold text-musgo underline underline-offset-4"
                    onClick={() => setEditing(e)}
                  >
                    Editar
                  </button>
                )}
                <button
                  type="button"
                  disabled={pending}
                  aria-label={`Apagar: ${text}`}
                  className="min-h-toque font-semibold text-musgo underline underline-offset-4"
                  onClick={() => run(() => deleteEventAction(e.id))}
                >
                  Apagar
                </button>
              </li>
            );
          })}
        </ul>
        <FormMessage message={error} />
      </section>
      {[game.teamA, game.teamB].map((t) => (
        <JogadoresDoTime key={t} peladaId={peladaId} game={game} presence={presence} team={t} isAdmin />
      ))}
      <section>
        <h2 className="tipo-tela mb-3">Adicionar gol</h2>
        <div className="flex flex-wrap gap-2">
          {[game.teamA, game.teamB].map((t) => (
            <Chip key={t} onClick={() => setAdding(t)}>
              <Colete team={t} />
              Gol do {teamName(t)}
            </Chip>
          ))}
        </div>
      </section>
      <ConfirmButton
        label="Excluir partida"
        warning="Apaga a partida e tira os gols e o resultado das estatísticas."
        confirmLabel="Excluir partida"
        action={() => deleteGameAction(peladaId, game.id)}
      />
    </div>
  );
}
