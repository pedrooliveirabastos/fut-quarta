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
  others = [],
  pending,
  error,
  onConfirm,
  onCancel,
  initial,
  confirmLabel = "Confirmar gol",
}: {
  team: number;
  players: Option[];
  /** Quem não está na partida e pode completar o time (entra sem tirar ninguém). */
  others?: Option[];
  pending: boolean;
  error?: string;
  onConfirm: (scorerId: string | null, assistId: string | null) => void;
  onCancel: () => void;
  /** Ao corrigir um lance: quem fez e quem deu a assistência hoje (null = gol contra / sem assistência). */
  initial?: { scorerId: string | null; assistId: string | null };
  confirmLabel?: string;
}) {
  // undefined = ainda não escolheu; null = gol contra
  const [scorer, setScorer] = useState<string | null | undefined>(initial ? initial.scorerId : undefined);
  const [assist, setAssist] = useState<string | null>(initial?.assistId ?? null);
  const [showOthers, setShowOthers] = useState(false);
  const everyone = showOthers ? [...players, ...others] : players;

  return (
    <div className="flex flex-1 flex-col gap-6">
      <section>
        <h2 className="tipo-tela mb-3">Quem fez?</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Quem fez">
          {everyone.map((p) => (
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
            {everyone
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
      {others.length > 0 && !showOthers && (
        <button type="button" className="tipo-texto min-h-toque self-start font-semibold text-musgo underline underline-offset-4" onClick={() => setShowOthers(true)}>
          Alguém de fora completou o time?
        </button>
      )}
      {showOthers && <p className="tipo-apoio text-texto-apoio">Quem não é do time entra na partida para este lado, sem tirar ninguém.</p>}
      <p className="tipo-apoio text-texto-apoio">Gol contra conta para o {teamName(team)} e não fica no nome de ninguém.</p>

      <div className="mt-auto flex flex-col items-center gap-3">
        <FormMessage message={error} />
        <button
          type="button"
          disabled={pending || scorer === undefined}
          className={cx(buttonClass("primary"), "w-full")}
          onClick={() => onConfirm(scorer ?? null, scorer ? assist : null)}
        >
          {pending ? "Salvando…" : confirmLabel}
        </button>
        <button type="button" className="tipo-texto min-h-toque underline underline-offset-4" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
