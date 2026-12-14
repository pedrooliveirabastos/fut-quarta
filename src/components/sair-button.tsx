"use client";

import { signOutAction } from "@/app/(auth)/actions";
import { unsubscribeThisDevice } from "./notificacoes";

/** Sair da conta, desligando antes as notificações deste aparelho. */
export function SairButton({ className }: { className: string }) {
  return (
    <form
      action={async () => {
        await unsubscribeThisDevice();
        await signOutAction();
      }}
    >
      <button type="submit" className={className}>
        Sair
      </button>
    </form>
  );
}
