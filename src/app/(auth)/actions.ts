"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signInSchema, signUpSchema } from "@/lib/validation/schemas";
import { fromZodError, pickValues, type ActionState } from "@/lib/action-state";

export async function signUpAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const result = await signUp(formData);
  // devolve nome/e-mail para o form não perder o que foi digitado (senha nunca)
  return { ...result, values: pickValues(formData, ["displayName", "email"]) };
}

async function signUp(formData: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    password: formData.get("password"),
    captchaToken: formData.get("cf-turnstile-response") || undefined,
  });
  if (!parsed.success) return fromZodError(parsed.error);

  const { displayName, email, password, captchaToken } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName }, captchaToken },
  });

  if (error) {
    if (error.code === "user_already_exists" || error.code === "email_exists") {
      return { ok: false, fieldErrors: { email: ["Este e-mail já está cadastrado"] } };
    }
    if (error.code === "weak_password") {
      return { ok: false, fieldErrors: { password: ["Senha fraca — use letras e números, mín. 8"] } };
    }
    if (error.code === "over_request_rate_limit" || error.status === 429) {
      return { ok: false, message: "Muitas tentativas. Aguarde alguns minutos." };
    }
    return { ok: false, message: "Não foi possível criar a conta. Tente novamente." };
  }

  // Com confirmação de e-mail desligada, o signUp já devolve sessão.
  if (!data.session) {
    return { ok: true, message: "Conta criada! Faça login para continuar." };
  }
  redirect("/");
}

export async function signInAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const result = await signIn(formData);
  return { ...result, values: pickValues(formData, ["email"]) };
}

async function signIn(formData: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    captchaToken: formData.get("cf-turnstile-response") || undefined,
  });
  if (!parsed.success) return fromZodError(parsed.error);

  const { email, password, captchaToken } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken },
  });

  if (error) {
    if (error.status === 429) {
      return { ok: false, message: "Muitas tentativas. Aguarde alguns minutos." };
    }
    // Mensagem genérica: não revela se o e-mail existe.
    return { ok: false, message: "E-mail ou senha inválidos." };
  }
  redirect("/");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
