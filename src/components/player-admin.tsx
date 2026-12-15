"use client";

import { useState, useTransition } from "react";
import { createInviteAction, revokeInviteAction, updatePlayerAction } from "@/app/(app)/actions";
import { buttonClass, campoClass, cx } from "@/components/ui";
import { NICKNAME_CHARS } from "@/lib/validation/schemas";

/**
 * O que o admin faz com um jogador sem conta: corrigir nome e apelido e cuidar do link de
 * primeiro acesso (gerar, copiar, cancelar). O link vale 7 dias e só abre uma vez.
 */
export function PlayerAdmin({
  userId,
  name,
  nickname,
  invited,
}: {
  userId: string;
  name: string;
  nickname: string;
  /** já existe um link vivo (o endereço em si só aparece na hora de gerar) */
  invited: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [url, setUrl] = useState<string>();
  const [hasLink, setHasLink] = useState(invited);
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [newName, setNewName] = useState(name);
  const [newNickname, setNewNickname] = useState(nickname);

  const run = (task: () => Promise<{ ok: boolean; url?: string; message?: string }>, onOk: (url?: string) => void) =>
    startTransition(async () => {
      setError(undefined);
      const res = await task();
      if (res.ok) onOk(res.url);
      else setError(res.message ?? "Não deu certo. Tente de novo.");
    });

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setError("Não deu para copiar. Selecione o link e copie.");
    }
  };

  if (editing) {
    return (
      <form
        className="flex flex-col gap-2 pb-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => updatePlayerAction(userId, newName, newNickname), () => setEditing(false));
        }}
      >
        <label htmlFor={`edit-name-${userId}`} className="sr-only">
          Nome de {name}
        </label>
        <input
          id={`edit-name-${userId}`}
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          maxLength={40}
          className={cx(campoClass, "min-w-0 border-texto-apoio")}
        />
        <label htmlFor={`edit-nick-${userId}`} className="sr-only">
          Apelido de {name}
        </label>
        <input
          id={`edit-nick-${userId}`}
          value={newNickname}
          onChange={(e) => setNewNickname(e.target.value.replace(new RegExp(`[^${NICKNAME_CHARS}]`, "g"), ""))}
          maxLength={40}
          autoCapitalize="none"
          autoCorrect="off"
          className={cx(campoClass, "min-w-0 border-texto-apoio")}
        />
        <div className="flex gap-2">
          <button type="submit" disabled={pending || newName.trim().length < 2 || newNickname.length < 2} className={buttonClass("compact")}>
            {pending ? "Salvando…" : "Salvar"}
          </button>
          <button type="button" disabled={pending} onClick={() => setEditing(false)} className={buttonClass("compact")}>
            Cancelar
          </button>
        </div>
        {error && <p role="alert" className="tipo-apoio font-semibold">{error}</p>}
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-2 pb-3">
      {url ? (
        <>
          <div className="flex gap-2">
            <input
              readOnly
              value={url}
              aria-label={`Link de primeiro acesso de ${name}`}
              onFocus={(e) => e.currentTarget.select()}
              className={cx(campoClass, "min-w-0 flex-1 border-texto-apoio")}
            />
            <button type="button" onClick={copy} className={buttonClass("compact")}>
              {copied ? "Copiado" : "Copiar"}
            </button>
          </div>
          <p className="tipo-apoio text-texto-apoio">Vale por 7 dias e só abre uma vez. Quem abrir escolhe e-mail e senha.</p>
        </>
      ) : hasLink ? (
        <p className="tipo-apoio text-texto-apoio">Já existe um link ativo. Para copiar de novo, gere outro.</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          aria-label={`${hasLink ? "Gerar outro link" : "Gerar link"} para ${name}`}
          className={buttonClass("compact")}
          onClick={() =>
            run(() => createInviteAction(userId), (created) => {
              setUrl(created);
              setHasLink(true);
              setCopied(false);
            })
          }
        >
          {pending ? "Aguarde…" : hasLink ? "Gerar outro link" : "Gerar link"}
        </button>
        {hasLink && (
          <button
            type="button"
            disabled={pending}
            aria-label={`Cancelar o link de ${name}`}
            className={buttonClass("compact")}
            onClick={() =>
              run(() => revokeInviteAction(userId), () => {
                setUrl(undefined);
                setHasLink(false);
              })
            }
          >
            Cancelar link
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          aria-label={`Editar ${name}`}
          className={buttonClass("compact")}
          onClick={() => {
            setNewName(name);
            setNewNickname(nickname);
            setEditing(true);
          }}
        >
          Editar
        </button>
      </div>
      {error && <p role="alert" className="tipo-apoio font-semibold">{error}</p>}
    </div>
  );
}
