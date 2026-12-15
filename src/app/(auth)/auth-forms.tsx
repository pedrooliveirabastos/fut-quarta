"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Captcha } from "@/components/captcha";
import { Field, FormMessage } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { initialActionState } from "@/lib/action-state";
import { activateAction, signInAction, signUpAction } from "./actions";

export function LoginForm({ nonce }: { nonce?: string }) {
  const [state, action] = useActionState(signInAction, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field
        label="Nome, apelido ou e-mail"
        name="identifier"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        defaultValue={state.values?.identifier}
        errors={state.fieldErrors?.identifier}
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
      <p className="tipo-apoio text-center text-texto-apoio">
        <Link href="/primeiro-acesso" className="inline-flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4">
          Logando pela primeira vez?
        </Link>
      </p>
      <p className="tipo-apoio text-center text-texto-apoio">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="inline-flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4">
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
        hint="Serve também para entrar. Não pode repetir."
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
      <p className="tipo-apoio text-center text-texto-apoio">
        Já tem conta?{" "}
        <Link href="/login" className="inline-flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4">
          Entrar
        </Link>
      </p>
    </form>
  );
}

export function ActivateForm({ token, nickname, displayName, nonce }: { token: string; nickname: string; displayName: string; nonce?: string }) {
  const [state, action] = useActionState(activateAction, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <p className="tipo-texto">
        Você é <strong className="font-semibold">{nickname}</strong>
        {displayName !== nickname && <span className="text-texto-apoio"> ({displayName})</span>}. Escolha o e-mail e a senha para entrar.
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
      <Field
        label="Confirmar senha"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        errors={state.fieldErrors?.confirmPassword}
      />
      <Captcha nonce={nonce} resetKey={state} />
      <FormMessage ok={state.ok} message={state.message} />
      <SubmitButton pendingText="Ativando…">Ativar minha conta</SubmitButton>
      {state.ok && (
        <p className="tipo-apoio text-center">
          <Link href="/login" className="inline-flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4">
            Ir para o login
          </Link>
        </p>
      )}
    </form>
  );
}
