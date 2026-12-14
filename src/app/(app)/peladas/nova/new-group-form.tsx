"use client";

import Link from "next/link";
import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Field, FormMessage } from "@/components/ui";
import { initialActionState } from "@/lib/action-state";
import { createGroupAction } from "../actions";

export function NewGroupForm() {
  const [state, action] = useActionState(createGroupAction, initialActionState);

  return (
    <form action={action} className="flex flex-1 flex-col gap-6" noValidate>
      <Field
        label="Nome da pelada"
        name="name"
        maxLength={60}
        required
        defaultValue={state.values?.name}
        hint="Você entra como admin e depois adiciona os jogadores."
        errors={state.fieldErrors?.name}
      />
      <div className="mt-auto flex flex-col items-center gap-3">
        <FormMessage ok={state.ok} message={state.message} />
        <SubmitButton className="w-full" pendingText="Criando…">
          Criar pelada
        </SubmitButton>
        <Link href="/" className="tipo-texto flex min-h-toque items-center underline underline-offset-4">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
