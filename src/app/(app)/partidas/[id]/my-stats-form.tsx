"use client";

import { useActionState } from "react";
import { Field, FormMessage } from "@/components/ui";
import { Icone } from "@/components/icone";
import { SubmitButton } from "@/components/submit-button";
import { initialActionState } from "@/lib/action-state";
import { saveMyStatsAction } from "../../actions";

function StatLabel({ icon, text }: { icon: "gol" | "assistencia"; text: string }) {
  return (
    <>
      <span className="text-musgo">
        <Icone nome={icon} tamanho={32} />
      </span>
      {text}
    </>
  );
}

export function MyStatsForm({ matchId, goals, assists }: { matchId: string; goals: number; assists: number }) {
  const [state, action] = useActionState(saveMyStatsAction, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="matchId" value={matchId} />
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={<StatLabel icon="gol" text="Gols" />}
          name="goals"
          type="number"
          inputMode="numeric"
          min={0}
          max={50}
          defaultValue={goals}
          errors={state.fieldErrors?.goals}
        />
        <Field
          label={<StatLabel icon="assistencia" text="Assistências" />}
          name="assists"
          type="number"
          inputMode="numeric"
          min={0}
          max={50}
          defaultValue={assists}
          errors={state.fieldErrors?.assists}
        />
      </div>
      <FormMessage ok={state.ok} message={state.message} />
      <SubmitButton pendingText="Salvando…">Salvar</SubmitButton>
    </form>
  );
}
