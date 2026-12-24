"use client";

import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { chipClass } from "@/components/chip";

// Passando disso, o resto fica atrás de "Ver todos" para a tela não virar uma parede de chips.
const SHOWN = 12;

/** Quem está na lista do dia: os primeiros em chips e, se houver mais, "Ver todos". */
export function PresenceChips({ players }: { players: { id: string; name: string; userId: string | null; avatarV: number | null; isGoalkeeper: boolean }[] }) {
  const [all, setAll] = useState(false);
  const visible = all ? players : players.slice(0, SHOWN);

  return (
    <>
      <ul className="mt-3 flex flex-wrap gap-2">
        {visible.map((p) => (
          <li key={p.id} className={chipClass()}>
            <Avatar userId={p.userId} version={p.avatarV} name={p.name} size="xs" />
            {p.name}
            {p.isGoalkeeper && <span className="text-texto-apoio">goleiro</span>}
          </li>
        ))}
      </ul>
      {players.length > SHOWN && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="tipo-texto mt-2 flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4"
        >
          {all ? "Ver menos" : `Ver todos (${players.length})`}
        </button>
      )}
    </>
  );
}
