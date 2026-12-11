"use client";

import { useState } from "react";
import { Chip } from "@/components/chip";
import { buttonClass, campoClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { addGuestAction, setGoalkeeperAction, setPresentAction } from "../actions";

type Athlete = { id: string; name: string; isGuest: boolean; present: boolean; isGoalkeeper: boolean };

export function PresenceEditor({ peladaId, athletes }: { peladaId: string; athletes: Athlete[] }) {
  const { run, pending, error } = useAction();
  const [guest, setGuest] = useState("");

  const list = (title: string, items: Athlete[]) =>
    items.length > 0 && (
      <section>
        <h2 className="tipo-tela mb-1">{title}</h2>
        <ul className="divide-y divide-divisoria">
          {items.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 py-2">
              <label className="tipo-texto flex min-h-toque min-w-0 flex-1 items-center gap-3 font-semibold">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-musgo"
                  checked={a.present}
                  disabled={pending}
                  onChange={(e) => run(() => setPresentAction(peladaId, a.id, e.target.checked))}
                />
                <span className="break-words">{a.name}</span>
              </label>
              {a.present && (
                <Chip
                  selected={a.isGoalkeeper}
                  disabled={pending}
                  aria-label={`${a.name} é goleiro`}
                  onClick={() => run(() => setGoalkeeperAction(peladaId, a.id, !a.isGoalkeeper))}
                >
                  Goleiro
                </Chip>
              )}
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <div className="flex flex-col gap-6">
      <FormMessage message={error} />
      {list("Jogadores", athletes.filter((a) => !a.isGuest))}
      {list("Convidados", athletes.filter((a) => a.isGuest))}
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addGuestAction(peladaId, guest), () => setGuest(""));
        }}
      >
        <label htmlFor="guest" className="tipo-apoio font-medium">
          Alguém de fora?
        </label>
        <div className="flex gap-2">
          <input
            id="guest"
            value={guest}
            onChange={(e) => setGuest(e.target.value)}
            maxLength={40}
            placeholder="Nome do convidado"
            className={cx(campoClass, "min-w-0 flex-1 border-texto-apoio")}
          />
          <button type="submit" disabled={pending || guest.trim().length < 2} className={buttonClass("compact")}>
            Adicionar
          </button>
        </div>
      </form>
    </div>
  );
}
