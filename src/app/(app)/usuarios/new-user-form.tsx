"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Field, FormMessage } from "@/components/ui";
import { initialActionState } from "@/lib/action-state";
import { createUserAction } from "../actions";

export function NewUserForm() {
  const [state, action] = useActionState(createUserAction, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field
        label="Nome"
        name="displayName"
        maxLength={40}
        required
        autoComplete="off"
        defaultValue={state.ok ? "" : state.values?.displayName}
        errors={state.fieldErrors?.displayName}
      />
      <Field
        label="E-mail"
        name="email"
        type="email"
        required
        autoComplete="off"
        defaultValue={state.ok ? "" : state.values?.email}
        errors={state.fieldErrors?.email}
      />
      <Field
        label="Senha provisória"
        name="password"
        type="text"
        required
        autoComplete="off"
        hint="Mínimo 8, com letras e números. A pessoa troca no Perfil."
        errors={state.fieldErrors?.password}
      />
      <FormMessage ok={state.ok} message={state.message} />
      <SubmitButton pendingText="Criando…">Criar usuário</SubmitButton>
    </form>
  );
}
