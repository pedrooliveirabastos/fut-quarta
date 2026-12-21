"use client";

import { useState, useTransition } from "react";
import { FolhaConfirmacao } from "@/components/folha-confirmacao";
import { buttonClass, cx, FormMessage } from "@/components/ui";
import type { ActionState } from "@/lib/action-state";
import { addMemberAction, removeMemberAction, setMemberRoleAction } from "../../../actions";

function useMemberAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  /** Roda a ação; `onOk` só roda se deu certo. */
  const run = (action: () => Promise<ActionState>, onOk?: () => void) =>
    startTransition(async () => {
      const res = await action();
      setError(res.ok ? undefined : res.message);
      if (res.ok) onOk?.();
    });
  return { pending, error, run, clearError: () => setError(undefined) };
}

export function MemberActions({ groupId, userId, name, role }: { groupId: string; userId: string; name: string; role: "admin" | "player" }) {
  const { pending, error, run, clearError } = useMemberAction();
  const [asking, setAsking] = useState<"role" | "remove" | null>(null);
  const next = role === "admin" ? "player" : "admin";

  const close = () => {
    setAsking(null);
    clearError();
  };
  // o que a folha pergunta e o que acontece ao confirmar
  const question =
    asking === "remove"
      ? {
          title: `Remover ${name} da pelada?`,
          text: "O histórico dele continua.",
          confirm: "Remover",
          action: () => removeMemberAction(groupId, userId),
        }
      : next === "admin"
        ? {
            title: `Tornar ${name} admin?`,
            text: "Ele passa a administrar esta pelada: jogadores, regras e dias.",
            confirm: "Tornar admin",
            action: () => setMemberRoleAction(groupId, userId, next),
          }
        : {
            title: `Tirar o admin de ${name}?`,
            text: "Ele continua na pelada como jogador.",
            confirm: "Tirar admin",
            action: () => setMemberRoleAction(groupId, userId, next),
          };

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex gap-2">
        <button type="button" disabled={pending} className={buttonClass("compact")} onClick={() => setAsking("role")}>
          {next === "admin" ? "Tornar admin" : "Tirar admin"}
        </button>
        <button type="button" disabled={pending} aria-label={`Remover ${name}`} className={buttonClass("compact")} onClick={() => setAsking("remove")}>
          Remover
        </button>
      </div>
      <FolhaConfirmacao aberta={asking !== null} onFechar={close} titulo={question.title} texto={question.text}>
        <FormMessage message={error} />
        <button type="button" disabled={pending} className={cx(buttonClass("primary"), "w-full")} onClick={() => run(question.action, close)}>
          {pending ? "Aguarde…" : question.confirm}
        </button>
        <button type="button" className={cx(buttonClass("ghost"), "w-full")} onClick={close}>
          Cancelar
        </button>
      </FolhaConfirmacao>
    </div>
  );
}

export function AddMember({ groupId, userId, name }: { groupId: string; userId: string; name: string }) {
  const { pending, error, run } = useMemberAction();
  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        aria-label={`Adicionar ${name}`}
        className={buttonClass("compact")}
        onClick={() => run(() => addMemberAction(groupId, userId))}
      >
        {pending ? "…" : "Adicionar"}
      </button>
      {error && <span className="text-xs font-semibold">{error}</span>}
    </div>
  );
}
