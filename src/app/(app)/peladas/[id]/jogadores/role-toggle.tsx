"use client";

import { useState, useTransition } from "react";
import { buttonClass } from "@/components/ui";
import type { ActionState } from "@/lib/action-state";
import { addMemberAction, removeMemberAction, setMemberRoleAction } from "../../../actions";

function useMemberAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const run = (action: () => Promise<ActionState>) =>
    startTransition(async () => {
      const res = await action();
      setError(res.ok ? undefined : res.message);
    });
  return { pending, error, run };
}

export function MemberActions({ groupId, userId, name, role }: { groupId: string; userId: string; name: string; role: "admin" | "player" }) {
  const { pending, error, run } = useMemberAction();
  const next = role === "admin" ? "player" : "admin";

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          className={buttonClass("compact")}
          onClick={() => {
            const msg = next === "admin" ? `Tornar ${name} admin desta pelada?` : `Tirar o papel de admin de ${name}?`;
            if (confirm(msg)) run(() => setMemberRoleAction(groupId, userId, next));
          }}
        >
          {next === "admin" ? "Tornar admin" : "Tirar admin"}
        </button>
        <button
          type="button"
          disabled={pending}
          aria-label={`Remover ${name}`}
          className={buttonClass("compact")}
          onClick={() => {
            if (confirm(`Remover ${name} da pelada? O histórico continua.`)) run(() => removeMemberAction(groupId, userId));
          }}
        >
          Remover
        </button>
      </div>
      {error && <span className="text-xs font-semibold">{error}</span>}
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
