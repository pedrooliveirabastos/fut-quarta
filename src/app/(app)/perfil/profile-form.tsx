"use client";

import { useActionState } from "react";
import { Field, FormMessage } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { initialActionState } from "@/lib/action-state";
import { updateProfileAction } from "../actions";

export function ProfileForm({ displayName, nickname, phone }: { displayName: string; nickname: string; phone: string }) {
  const [state, action] = useActionState(updateProfileAction, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field
        label="Nome"
        name="displayName"
        hint="Serve para entrar. Não pode repetir."
        defaultValue={state.values?.displayName ?? displayName}
        maxLength={40}
        required
        errors={state.fieldErrors?.displayName}
      />
      <Field
        label="Apelido"
        name="nickname"
        hint="Aparece nas listas e nos times. Só letras e números, sem espaço. Não pode repetir."
        defaultValue={state.values?.nickname ?? nickname}
        maxLength={40}
        required
        errors={state.fieldErrors?.nickname}
      />
      <Field
        label="Celular (opcional)"
        name="phone"
        type="tel"
        autoComplete="tel"
        hint="Só os admins veem."
        defaultValue={state.values?.phone ?? phone}
        maxLength={20}
        errors={state.fieldErrors?.phone}
      />
      <FormMessage ok={state.ok} message={state.message} />
      <SubmitButton pendingText="Salvando…">Salvar</SubmitButton>
    </form>
  );
}
