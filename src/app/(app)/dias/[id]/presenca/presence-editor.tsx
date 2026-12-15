"use client";

import { useState } from "react";
import { Chip } from "@/components/chip";
import { buttonClass, campoClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { NICKNAME_CHARS } from "@/lib/validation/schemas";
import { createPlayerAction, setGoalkeeperAction, setPresentAction } from "../actions";

type Athlete = { id: string; name: string; fullName: string; active: boolean; present: boolean; isGoalkeeper: boolean };

// busca sem acento e sem diferenciar maiúscula
const key = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function PresenceEditor({ peladaId, athletes }: { peladaId: string; athletes: Athlete[] }) {
  const { run, pending, error } = useAction();
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [search, setSearch] = useState("");
  const term = key(search.trim());
  const shown = term ? athletes.filter((a) => key(a.name).includes(term) || key(a.fullName).includes(term)) : athletes;

  const list = (title: string, items: Athlete[]) =>
    items.length > 0 && (
      <section>
        <h2 className="tipo-tela mb-1">{title}</h2>
        <ul className="divide-y divide-divisoria">
          {items.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0 flex-1">
                <label className="tipo-texto flex min-h-toque items-center gap-3 font-semibold">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-musgo"
                    checked={a.present}
                    disabled={pending}
                    onChange={(e) => run(() => setPresentAction(peladaId, a.id, e.target.checked))}
                  />
                  <span className="break-words">{a.name}</span>
                </label>
                {(a.fullName !== a.name || !a.active) && (
                  <p className="tipo-apoio pl-8 text-texto-apoio">
                    {[a.fullName !== a.name ? a.fullName : undefined, a.active ? undefined : "sem conta"].filter(Boolean).join(", ")}
                  </p>
                )}
              </div>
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
      <div className="flex flex-col gap-2">
        <label htmlFor="player-search" className="sr-only">
          Buscar jogador por apelido ou nome
        </label>
        <input
          id="player-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por apelido ou nome"
          className={cx(campoClass, "min-w-0 border-texto-apoio")}
        />
        {term && shown.length === 0 && <p className="tipo-apoio text-texto-apoio">Ninguém com esse nome. Crie o jogador abaixo.</p>}
      </div>
      {list("Jogadores", shown)}
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => createPlayerAction(peladaId, name, nickname), () => {
            setName("");
            setNickname("");
          });
        }}
      >
        <p className="tipo-apoio font-medium">Jogador novo?</p>
        <label htmlFor="player-name" className="sr-only">
          Nome
        </label>
        <input
          id="player-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          placeholder="Nome"
          className={cx(campoClass, "min-w-0 border-texto-apoio")}
        />
        <div className="flex gap-2">
          <label htmlFor="player-nickname" className="sr-only">
            Apelido
          </label>
          <input
            id="player-nickname"
            value={nickname}
            onChange={(e) => setNickname(e.target.value.replace(new RegExp(`[^${NICKNAME_CHARS}]`, "g"), ""))}
            maxLength={40}
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="Apelido (sem espaço)"
            className={cx(campoClass, "min-w-0 flex-1 border-texto-apoio")}
          />
          <button
            type="submit"
            disabled={pending || name.trim().length < 2 || nickname.length < 2}
            className={buttonClass("compact")}
          >
            Criar
          </button>
        </div>
        <p className="tipo-apoio text-texto-apoio">Fica vinculado a esta pelada e entra na lista do dia.</p>
      </form>
    </div>
  );
}
