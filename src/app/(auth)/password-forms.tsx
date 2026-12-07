"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Captcha } from "@/components/captcha";
import { Field, FormMessage } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { initialActionState } from "@/lib/action-state";
import { requestPasswordResetAction, resetPasswordAction } from "./actions";

export function ForgotPasswordForm({ nonce }: { nonce?: string }) {
  const [state, action] = useActionState(requestPasswordResetAction, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <p className="tipo-apoio text-texto-apoio">
        Informe o e-mail da sua conta. Vamos enviar um link para você criar uma nova senha.
      </p>
      <Field
        label="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        errors={state.fieldErrors?.email}
      />
      <Captcha nonce={nonce} resetKey={state} />
      <FormMessage ok={state.ok} message={state.message} />
      <SubmitButton pendingText="Enviando…">Enviar link</SubmitButton>
      <p className="tipo-apoio text-center">
        <Link href="/login" className="inline-flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4">
          Voltar para o login
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ tokenHash }: { tokenHash: string }) {
  const [state, action] = useActionState(resetPasswordAction, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="tokenHash" value={tokenHash} />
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
      <FormMessage ok={state.ok} message={state.message ?? state.fieldErrors?.tokenHash?.[0]} />
      <SubmitButton pendingText="Salvando…">Salvar nova senha</SubmitButton>
      {state.ok === false && state.message && (
        <p className="tipo-apoio text-center">
          <Link href="/esqueci-senha" className="inline-flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4">
            Pedir um novo link
          </Link>
        </p>
      )}
    </form>
  );
}
