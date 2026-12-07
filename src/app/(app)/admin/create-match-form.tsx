"use client";

import { useActionState } from "react";
import { Field, FormMessage } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { initialActionState } from "@/lib/action-state";
import { createMatchAction } from "../actions";

export function CreateMatchForm() {
  const [state, action] = useActionState(createMatchAction, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field
        label="Data e hora"
        name="playedAt"
        type="datetime-local"
        required
        defaultValue={state.values?.playedAt}
        errors={state.fieldErrors?.playedAt}
      />
      <Field label="Local" name="location" maxLength={120} placeholder="Ex.: Quadra do clube" defaultValue={state.values?.location} errors={state.fieldErrors?.location} />
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Observações</span>
        <textarea
          name="notes"
          maxLength={500}
          rows={3}
          defaultValue={state.values?.notes}
          className="rounded-xl border border-border bg-surface px-3 py-2 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
        />
        {state.fieldErrors?.notes && <span className="text-xs text-red-500">{state.fieldErrors.notes[0]}</span>}
      </label>
      <FormMessage ok={state.ok} message={state.message} />
      <SubmitButton pendingText="Criando…">Criar partida</SubmitButton>
    </form>
  );
}
