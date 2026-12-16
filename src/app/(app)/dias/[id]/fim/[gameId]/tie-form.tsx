"use client";

import { useState } from "react";
import { Colete, teamName } from "@/components/colete";
import { buttonClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { decideTieAction } from "../../actions";

export function TieForm({ gameId, teams, allowBothOut, defaultBothOut, sameStreak }: { gameId: string; teams: [number, number]; allowBothOut: boolean; defaultBothOut: boolean; sameStreak: boolean }) {
  const [choice, setChoice] = useState<number | undefined>(allowBothOut && defaultBothOut ? 0 : undefined);
  const { run, pending, error } = useAction();
  const option = (selected: boolean) =>
    cx(
      "tipo-botao flex min-h-24 items-center justify-center gap-3 rounded-2xl border-2 border-branco px-3",
      selected ? "bg-folha text-quase-preto" : "text-branco",
    );

  return (
    <div className="flex flex-1 flex-col gap-3">
      <h2 className="tipo-time">Quem fica?</h2>
      <p className="tipo-apoio">{sameStreak ? "Os dois times jogaram o mesmo número de partidas seguidas. Decidam no par ou ímpar." : "Decidido no par ou ímpar."}</p>
      <div className="grid grid-cols-2 gap-3">
        {teams.map((t) => (
          <button key={t} type="button" aria-pressed={choice === t} className={option(choice === t)} onClick={() => setChoice(t)}>
            <Colete team={t} />
            {teamName(t)}
          </button>
        ))}
        {allowBothOut && (
          <button type="button" aria-pressed={choice === 0} className={cx(option(choice === 0), "col-span-2 min-h-16")} onClick={() => setChoice(0)}>
            Os dois saem
          </button>
        )}
      </div>
      <p className="tipo-apoio">A partida conta como empate para os dois times.</p>
      <div className="mt-auto flex flex-col gap-3">
        <FormMessage message={error} />
        <button
          type="button"
          disabled={pending || choice === undefined}
          className={cx(buttonClass("primary"), "w-full")}
          onClick={() => run(() => decideTieAction(gameId, choice!))}
        >
          Confirmar e seguir
        </button>
      </div>
    </div>
  );
}
