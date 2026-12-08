"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { initialActionState } from "@/lib/action-state";
import { setMatchStatusAction } from "../../actions";

export function MatchStatusForm({ matchId, status }: { matchId: string; status: "open" | "closed" }) {
  const next = status === "open" ? "closed" : "open";
  const [state, action] = useActionState(setMatchStatusAction.bind(null, matchId, next), initialActionState);

  return (
    <form action={action} className="flex flex-col gap-2">
      <FormMessage ok={state.ok} message={state.message} />
      <SubmitButton variant="ghost" className="w-full" pendingText="Atualizando…">
        {status === "open" ? "Encerrar partida" : "Reabrir partida"}
      </SubmitButton>
      {status === "open" && (
        <p className="tipo-apoio text-center text-texto-apoio">Encerrar trava as estatísticas.</p>
      )}
    </form>
  );
}
