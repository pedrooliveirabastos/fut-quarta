"use client";

import { useState } from "react";
import { Chip } from "@/components/chip";
import { cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import type { Present } from "@/lib/jornada/data";
import { saveTiersAction } from "./actions";

const link = "tipo-texto min-h-toque self-start font-semibold text-musgo underline underline-offset-4";

/**
 * Tiers do dia (opcional): o admin separa os jogadores em grupos antes de sortear.
 * Só o admin vê; os times mostrados e copiados nunca citam o tier.
 */
export function TierSection({ peladaId, presence }: { peladaId: string; presence: Present[] }) {
  const players = presence.filter((p) => !p.isGoalkeeper);
  const [tiers, setTiers] = useState<string[][]>(() => {
    const max = Math.max(1, ...players.map((p) => p.tier ?? 0));
    return Array.from({ length: max }, (_, i) =>
      players
        .filter((p) => p.tier === i + 1)
        .sort((a, b) => (a.tierOrder ?? 0) - (b.tierOrder ?? 0))
        .map((p) => p.athleteId),
    );
  });
  const [active, setActive] = useState(0);
  const { run, error } = useAction();
  const names = new Map(players.map((p) => [p.athleteId, p.name]));
  const placed = new Set(tiers.flat());
  const free = players.filter((p) => !placed.has(p.athleteId));
  const started = placed.size > 0;

  function change(next: string[][]) {
    setTiers(next);
    run(() => saveTiersAction(peladaId, next.map((t) => t.filter((x) => names.has(x)))));
  }

  return (
    <section className="flex flex-col gap-3 border-b border-divisoria pb-6">
      <div>
        <h2 className="tipo-texto font-semibold">Tiers</h2>
        <p className="tipo-apoio text-texto-apoio">
          Opcional. Separe os jogadores em grupos de nível parecido antes de sortear: cada time recebe um de cada tier.
        </p>
      </div>
      {tiers.map((ids, t) => (
        <div key={t} className={cx("rounded-2xl border-2 p-3", active === t ? "border-musgo" : "border-divisoria")}>
          <button type="button" aria-pressed={active === t} className="tipo-texto min-h-toque w-full text-left font-semibold" onClick={() => setActive(t)}>
            Tier {t + 1}
          </button>
          <div className="flex flex-wrap gap-2">
            {ids
              .filter((x) => names.has(x))
              .map((x) => (
                <Chip key={x} aria-label={`Tirar ${names.get(x)} do Tier ${t + 1}`} onClick={() => change(tiers.map((list) => list.filter((y) => y !== x)))}>
                  {names.get(x)}
                </Chip>
              ))}
            {ids.length === 0 && <span className="tipo-apoio text-texto-apoio">Vazio</span>}
          </div>
        </div>
      ))}
      <button
        type="button"
        className={link}
        onClick={() => {
          setTiers([...tiers, []]);
          setActive(tiers.length);
        }}
      >
        Adicionar tier
      </button>
      {free.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="tipo-apoio text-texto-apoio">
            {started ? "Falta colocar em um tier:" : "Toque no jogador para colocar no tier escolhido."}
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Jogadores sem tier">
            {free.map((p) => (
              <Chip key={p.athleteId} onClick={() => change(tiers.map((list, t) => (t === active ? [...list, p.athleteId] : list)))}>
                {p.name}
              </Chip>
            ))}
          </div>
        </div>
      )}
      <FormMessage message={error} />
    </section>
  );
}
