"use client";

import { useActionState } from "react";
import { Field, FormMessage } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { initialActionState } from "@/lib/action-state";
import { updateProfileAction } from "../actions";

export function ProfileForm({ displayName }: { displayName: string }) {
  const [state, action] = useActionState(updateProfileAction, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field
        label="Nome na lista de jogadores"
        name="displayName"
        hint="Serve também para entrar. Não pode repetir."
        defaultValue={state.values?.displayName ?? displayName}
        maxLength={40}
        required
        errors={state.fieldErrors?.displayName}
      />
      <FormMessage ok={state.ok} message={state.message} />
      <SubmitButton pendingText="Salvando…">Salvar</SubmitButton>
    </form>
  );
}
