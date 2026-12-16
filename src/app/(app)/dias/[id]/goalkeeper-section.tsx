"use client";

import { Chip } from "@/components/chip";
import { FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import type { Present } from "@/lib/jornada/data";
import { goalkeeperSlots } from "@/lib/jornada/goalkeepers";
import { setGoalkeeperSlotAction } from "./actions";

/**
 * Modo "goleiros fixos nos lados": cada goleiro fica num gol e os times rodam na frente dele.
 * Escolher um goleiro para um gol troca de lugar com quem estava lá.
 */
export function GoalkeeperSection({ peladaId, presence }: { peladaId: string; presence: Present[] }) {
  const { run, pending, error } = useAction();
  const keepers = presence.filter((p) => p.isGoalkeeper);
  if (keepers.length === 0) return null;
  const { gol1, gol2, reserve } = goalkeeperSlots(keepers);

  const gol = (slot: 1 | 2, current: Present | null) => (
    <div key={slot}>
      <p className="tipo-texto font-semibold">
        Gol {slot}
        <span className="tipo-apoio ml-2 font-medium text-texto-apoio">{slot === 1 ? "lado do primeiro time" : "lado do segundo time"}</span>
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={`Goleiro do gol ${slot}`}>
        {keepers.map((k) => (
          <Chip key={k.athleteId} selected={current?.athleteId === k.athleteId} disabled={pending} onClick={() => run(() => setGoalkeeperSlotAction(peladaId, k.athleteId, slot))}>
            {k.name}
          </Chip>
        ))}
      </div>
      {!current && <p className="tipo-apoio text-texto-apoio">Sem goleiro neste gol.</p>}
    </div>
  );

  return (
    <section className="flex flex-col gap-3 border-b border-divisoria pb-6">
      <div>
        <h2 className="tipo-texto font-semibold">Goleiros</h2>
        <p className="tipo-apoio text-texto-apoio">Cada um fica no seu gol e os times rodam. Ao trocar, o outro vai para o lugar dele.</p>
      </div>
      {gol(1, gol1)}
      {gol(2, gol2)}
      {reserve.length > 0 && <p className="tipo-apoio text-texto-apoio">Reserva: {reserve.map((k) => k.name).join(", ")}</p>}
      <FormMessage message={error} />
    </section>
  );
}
