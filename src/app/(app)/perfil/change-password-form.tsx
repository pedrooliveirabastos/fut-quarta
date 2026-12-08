"use client";

import { useActionState, useEffect, useRef } from "react";
import { Captcha } from "@/components/captcha";
import { Field, FormMessage } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { initialActionState } from "@/lib/action-state";
import { changePasswordAction } from "../actions";

export function ChangePasswordForm({ nonce }: { nonce?: string }) {
  const [state, action] = useActionState(changePasswordAction, initialActionState);
  const formRef = useRef<HTMLFormElement>(null);

  // limpa os campos depois de trocar com sucesso
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-4" noValidate>
      <Field
        label="Senha atual"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        required
        errors={state.fieldErrors?.currentPassword}
      />
      <Field
        label="Nova senha"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
        hint="Mínimo 8 caracteres, com letras e números."
        errors={state.fieldErrors?.newPassword}
      />
      <Field
        label="Confirmar nova senha"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        errors={state.fieldErrors?.confirmPassword}
      />
      <Captcha nonce={nonce} resetKey={state} />
      <FormMessage ok={state.ok} message={state.message} />
      <SubmitButton variant="ghost" pendingText="Trocando…">Trocar senha</SubmitButton>
    </form>
  );
}
