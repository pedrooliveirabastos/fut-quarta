"use client";

import { useState } from "react";
import { createGroupPlayerAction } from "@/app/(app)/actions";
import { buttonClass, campoClass, cx } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { NICKNAME_CHARS } from "@/lib/validation/schemas";

/** Jogador novo (sem conta), já vinculado à pelada. A conta vem depois, pelo link de primeiro acesso. */
export function NewPlayerForm({ groupId }: { groupId: string }) {
  const { run, pending, error } = useAction();
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => createGroupPlayerAction(groupId, name, nickname), () => {
          setName("");
          setNickname("");
        });
      }}
    >
      <label htmlFor="new-player-name" className="sr-only">
        Nome do jogador novo
      </label>
      <input
        id="new-player-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={40}
        placeholder="Nome"
        className={cx(campoClass, "min-w-0 border-texto-apoio")}
      />
      <div className="flex gap-2">
        <label htmlFor="new-player-nickname" className="sr-only">
          Apelido do jogador novo
        </label>
        <input
          id="new-player-nickname"
          value={nickname}
          onChange={(e) => setNickname(e.target.value.replace(new RegExp(`[^${NICKNAME_CHARS}]`, "g"), ""))}
          maxLength={40}
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="Apelido (sem espaço)"
          className={cx(campoClass, "min-w-0 flex-1 border-texto-apoio")}
        />
        <button type="submit" disabled={pending || name.trim().length < 2 || nickname.length < 2} className={buttonClass("compact")}>
          {pending ? "Criando…" : "Criar"}
        </button>
      </div>
      <p className="tipo-apoio text-texto-apoio">Fica nesta pelada, sem conta. Depois é só gerar o link de primeiro acesso.</p>
      {error && <p role="alert" className="tipo-apoio font-semibold">{error}</p>}
    </form>
  );
}
