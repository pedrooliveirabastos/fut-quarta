"use client";

import { useState } from "react";
import { addMemberAction, createGroupPlayerAction } from "@/app/(app)/actions";
import { AvisoExistente } from "@/components/aviso-existente";
import { buttonClass, campoClass, cx } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { acharConflitos, type Existente } from "@/lib/jogador-existente";
import { NICKNAME_CHARS } from "@/lib/validation/schemas";

/** Jogador novo (sem conta), já vinculado à pelada. A conta vem depois, pelo link de primeiro acesso. */
export function NewPlayerForm({
  groupId,
  existentes,
}: {
  groupId: string;
  existentes: Existente[];
}) {
  const { run, pending, error } = useAction();
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const adicionar = useAction();
  const conflitos = acharConflitos(name, nickname, existentes);

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => createGroupPlayerAction(groupId, name, nickname),
          () => {
            setName("");
            setNickname("");
          },
        );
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
          onChange={(e) =>
            setNickname(
              e.target.value.replace(
                new RegExp(`[^${NICKNAME_CHARS}]`, "g"),
                "",
              ),
            )
          }
          maxLength={40}
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="Apelido (sem espaço)"
          className={cx(campoClass, "min-w-0 flex-1 border-texto-apoio")}
        />
        <button
          type="submit"
          disabled={
            pending ||
            conflitos.length > 0 ||
            name.trim().length < 2 ||
            nickname.length < 2
          }
          className={buttonClass("compact")}
        >
          {pending ? "Criando…" : "Criar"}
        </button>
      </div>
      <AvisoExistente
        conflitos={conflitos}
        acao={(id, nome) => (
          <button
            type="button"
            disabled={adicionar.pending}
            aria-label={`Adicionar ${nome} à pelada`}
            className={buttonClass("compact")}
            onClick={() =>
              adicionar.run(
                async () => {
                  const r = await addMemberAction(groupId, id);
                  return { ok: r.ok === true, message: r.message };
                },
                () => {
                  setName("");
                  setNickname("");
                },
              )
            }
          >
            {adicionar.pending ? "…" : "Adicionar"}
          </button>
        )}
      />
      {adicionar.error && (
        <p role="alert" className="tipo-apoio font-semibold">
          {adicionar.error}
        </p>
      )}
      <p className="tipo-apoio text-texto-apoio">
        Fica nesta pelada, sem conta. Depois é só gerar o link de primeiro
        acesso.
      </p>
      {error && (
        <p role="alert" className="tipo-apoio font-semibold">
          {error}
        </p>
      )}
    </form>
  );
}
