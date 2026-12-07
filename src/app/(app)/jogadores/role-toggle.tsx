"use client";

import { useState, useTransition } from "react";
import { buttonClass } from "@/components/ui";
import { setMemberRoleAction } from "../actions";

export function RoleToggle({ userId, role }: { userId: string; role: "admin" | "player" }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const next = role === "admin" ? "player" : "admin";

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        className={`${buttonClass("ghost")} min-h-9 px-3 text-xs`}
        onClick={() => {
          const msg =
            next === "admin" ? "Tornar este jogador admin?" : "Remover o papel de admin deste jogador?";
          if (!confirm(msg)) return;
          startTransition(async () => {
            const res = await setMemberRoleAction(userId, next);
            setError(res.ok ? undefined : res.message);
          });
        }}
      >
        {pending ? "…" : next === "admin" ? "Tornar admin" : "Tirar admin"}
      </button>
      {error && <span className="text-xs text-red-500">{error}</span>}
    </div>
  );
}
