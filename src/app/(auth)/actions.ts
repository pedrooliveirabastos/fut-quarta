"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validation/schemas";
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
    if (error.code === "captcha_failed") {
      return { ok: false, message: "A verificação anti-robô falhou. Tente de novo." };
    }
    // Mensagem genérica: não revela se o e-mail existe.
    return { ok: false, message: "E-mail ou senha inválidos. Confira e tente de novo." };
  }
  redirect("/");
}

// ------------------------------------------------------- esqueci a senha ----

export async function requestPasswordResetAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
    captchaToken: formData.get("cf-turnstile-response") || undefined,
  });
  if (!parsed.success) {
    return { ...fromZodError(parsed.error), values: pickValues(formData, ["email"]) };
  }

  const supabase = await createClient();
  // O link do e-mail é montado pelo template (Site URL + token_hash).
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    captchaToken: parsed.data.captchaToken,
  });

  if (error?.status === 429) {
    return { ok: false, message: "Muitos pedidos. Aguarde alguns minutos e tente de novo." };
  }
  // Mesma resposta exista ou não a conta: não revela quais e-mails estão cadastrados.
  return {
    ok: true,
    message: "Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Confira também o spam.",
  };
}

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse({
    tokenHash: formData.get("tokenHash"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  // Valida a senha ANTES de consumir o token (ele só pode ser usado uma vez).
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createClient();
  const { error: otpError } = await supabase.auth.verifyOtp({
    type: "recovery",
    token_hash: parsed.data.tokenHash,
  });
  if (otpError) {
    return { ok: false, message: "Link inválido ou expirado. Peça um novo em “Esqueci minha senha”." };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.newPassword });
  if (error) {
    await supabase.auth.signOut();
    return {
      ok: false,
      message:
        error.code === "weak_password"
          ? "Senha fraca. Peça um novo link e use letras e números, mín. 8."
          : "Não foi possível redefinir a senha. Peça um novo link.",
    };
  }

  // Derruba sessões antigas (ex.: de quem pudesse estar usando a conta).
  await supabase.auth.signOut({ scope: "others" });
  redirect("/");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
