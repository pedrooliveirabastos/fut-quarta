"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Captcha } from "@/components/captcha";
import { Field, FormMessage } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { initialActionState } from "@/lib/action-state";
import { signInAction, signUpAction } from "./actions";

export function LoginForm({ nonce }: { nonce?: string }) {
  const [state, action] = useActionState(signInAction, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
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
      <Field
        label="Senha"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        errors={state.fieldErrors?.password}
      />
      <Captcha nonce={nonce} resetKey={state} />
      <FormMessage ok={state.ok} message={state.message} />
      <SubmitButton pendingText="Entrando…">Entrar</SubmitButton>
      <p className="text-center text-sm">
        <Link href="/esqueci-senha" className="text-muted-foreground underline-offset-4 hover:underline">
          Esqueci minha senha
        </Link>
      </p>
      <p className="text-center text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-semibold text-brand underline-offset-4 hover:underline">
          Criar conta
        </Link>
      </p>
    </form>
  );
}

export function SignUpForm({ nonce }: { nonce?: string }) {
  const [state, action] = useActionState(signUpAction, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field
        label="Seu nome (aparece na lista de jogadores)"
        name="displayName"
        autoComplete="nickname"
        maxLength={40}
        required
        defaultValue={state.values?.displayName}
        errors={state.fieldErrors?.displayName}
      />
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
      <Field
        label="Senha"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
        hint="Mínimo 8 caracteres, com letras e números."
        errors={state.fieldErrors?.password}
      />
      <Captcha nonce={nonce} resetKey={state} />
      <FormMessage ok={state.ok} message={state.message} />
      <SubmitButton pendingText="Criando conta…">Criar conta</SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        Já tem conta?{" "}
        <Link href="/login" className="font-semibold text-brand underline-offset-4 hover:underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}
