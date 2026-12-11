"use client";

import { useState } from "react";
import { Chip } from "@/components/chip";
import { teamName } from "@/components/colete";
import { buttonClass, cx, FormMessage } from "@/components/ui";

export type Option = { id: string; name: string };

/** "Quem fez?" e "Assistência": usado no jogo ao vivo e na correção depois. */
export function GoalForm({
  team,
  players,
  pending,
  error,
  onConfirm,
  onCancel,
}: {
  team: number;
  players: Option[];
  pending: boolean;
  error?: string;
  onConfirm: (scorerId: string | null, assistId: string | null) => void;
  onCancel: () => void;
}) {
  // undefined = ainda não escolheu; null = gol contra
  const [scorer, setScorer] = useState<string | null>();
  const [assist, setAssist] = useState<string | null>(null);

  return (
    <div className="flex flex-1 flex-col gap-6">
      <section>
        <h2 className="tipo-tela mb-3">Quem fez?</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Quem fez">
          {players.map((p) => (
            <Chip
              key={p.id}
              selected={scorer === p.id}
              onClick={() => {
                setScorer(p.id);
                if (assist === p.id) setAssist(null);
              }}
            >
              {p.name}
            </Chip>
          ))}
          <Chip selected={scorer === null} className={scorer === null ? "" : "border-dashed border-texto-apoio"} onClick={() => setScorer(null)}>
            Gol contra
          </Chip>
        </div>
      </section>

      {scorer !== null && (
        <section>
          <h2 className="tipo-tela mb-3">Assistência</h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Assistência">
            {players
              .filter((p) => p.id !== scorer)
              .map((p) => (
                <Chip key={p.id} selected={assist === p.id} onClick={() => setAssist(p.id)}>
                  {p.name}
                </Chip>
              ))}
            <Chip selected={assist === null} onClick={() => setAssist(null)}>
              Sem assistência
            </Chip>
          </div>
        </section>
      )}
      <p className="tipo-apoio text-texto-apoio">Gol contra conta para o {teamName(team)} e não fica no nome de ninguém.</p>

      <div className="mt-auto flex flex-col items-center gap-3">
        <FormMessage message={error} />
        <button
          type="button"
          disabled={pending || scorer === undefined}
          className={cx(buttonClass("primary"), "w-full")}
          onClick={() => onConfirm(scorer ?? null, scorer ? assist : null)}
        >
          {pending ? "Salvando…" : "Confirmar gol"}
        </button>
        <button type="button" className="tipo-texto min-h-toque underline underline-offset-4" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
