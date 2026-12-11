"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { fromZodError, pickValues, type ActionState } from "@/lib/action-state";
import {
  changePasswordSchema,
  displayNameSchema,
  phoneSchema,
  rulesSchema,
  roleSchema,
  uuidSchema,
} from "@/lib/validation/schemas";

// Regra: TODA action revalida a sessão e o papel no servidor, e o RLS no
// banco é a última barreira. Nunca confie em dados escondidos na tela.

// ---------------------------------------------------------------- admin ----

export async function setMemberRoleAction(userId: string, role: string): Promise<ActionState> {
  const session = await requireAdmin();
  const uid = uuidSchema.parse(userId);
  const newRole = roleSchema.parse(role);

  const supabase = await createClient();
  const { error } = await supabase
    .from("group_members")
    .update({ role: newRole })
    .eq("group_id", session.groupId)
    .eq("user_id", uid);

  if (error) {
    return {
      ok: false,
      message:
        error.code === "23514"
          ? "O grupo precisa ter pelo menos um admin."
          : "Não foi possível alterar o papel. Tente de novo.",
    };
  }
  revalidatePath("/jogadores");
  return { ok: true };
}

// --------------------------------------------------------------- jogador ----

export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireUser();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
    captchaToken: formData.get("cf-turnstile-response") || undefined,
  });
  if (!parsed.success) return fromZodError(parsed.error);
  if (!session.email) return { ok: false, message: "Conta sem e-mail cadastrado. Fale com um admin." };

  const supabase = await createClient();

  // Reautentica com a senha atual: quem pegar uma sessão aberta não troca a senha.
  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email: session.email,
    password: parsed.data.currentPassword,
    options: { captchaToken: parsed.data.captchaToken },
  });
  if (reauthError) {
    if (reauthError.status === 429) return { ok: false, message: "Muitas tentativas. Aguarde alguns minutos." };
    if (reauthError.code === "invalid_credentials") {
      return { ok: false, fieldErrors: { currentPassword: ["Senha atual incorreta"] } };
    }
    if (reauthError.code === "captcha_failed") {
      return { ok: false, message: "A verificação anti-robô falhou. Tente de novo." };
    }
    return { ok: false, message: "Não foi possível conferir a senha atual. Tente de novo." };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.newPassword });
  if (error) {
    if (error.code === "weak_password") {
      return { ok: false, fieldErrors: { newPassword: ["Senha fraca — use letras e números, mín. 8"] } };
    }
    if (error.code === "same_password") {
      return { ok: false, fieldErrors: { newPassword: ["A nova senha precisa ser diferente da atual"] } };
    }
    return { ok: false, message: "Não foi possível trocar a senha. Tente de novo." };
  }

  // Encerra as sessões nos outros aparelhos; esta continua ativa.
  await supabase.auth.signOut({ scope: "others" });
  return { ok: true, message: "Senha alterada! Outros aparelhos foram desconectados." };
}

export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const result = await updateProfile(formData);
  return result.ok ? result : { ...result, values: pickValues(formData, ["displayName", "nickname", "phone"]) };
}

async function updateProfile(formData: FormData): Promise<ActionState> {
  const session = await requireUser();
  const parsed = z
    .object({ displayName: displayNameSchema, nickname: displayNameSchema, phone: phoneSchema })
    .safeParse({
      displayName: formData.get("displayName"),
      nickname: formData.get("nickname"),
      phone: formData.get("phone") ?? "",
    });
  if (!parsed.success) return fromZodError(parsed.error);
  const { displayName, nickname, phone } = parsed.data;
  const failed = { ok: false, message: "Não foi possível salvar. Tente de novo." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName, nickname })
    .eq("id", session.userId);

  if (error?.code === "23505") {
    return error.message.includes("nickname")
      ? { ok: false, fieldErrors: { nickname: ["Esse apelido já existe. Escolha outro."] } }
      : { ok: false, fieldErrors: { displayName: ["Esse nome já existe. Escolha outro."] } };
  }
  if (error) return failed;

  const saved = phone
    ? await supabase.from("profile_phones").upsert({ user_id: session.userId, phone })
    : await supabase.from("profile_phones").delete().eq("user_id", session.userId);
  if (saved.error) return failed;

  revalidatePath("/", "layout");
  return { ok: true, message: "Perfil atualizado!" };
}

// ---------------------------------------------------------------- regras ----

export async function saveRulesAction(input: unknown): Promise<{ ok: boolean; message?: string }> {
  const session = await requireAdmin();
  const parsed = rulesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Confira os valores." };

  const supabase = await createClient();
  const { error } = await supabase.from("group_rules").upsert({
    group_id: session.groupId,
    duration_min: parsed.data.durationMin,
    goal_limit: parsed.data.goalLimit,
    first_goal_limit: parsed.data.firstGoalLimit,
    tie_rule: parsed.data.tieRule,
  });
  if (error) return { ok: false, message: "Não foi possível salvar. Tente de novo." };
  revalidatePath("/perfil/regras");
  return { ok: true, message: "Regras salvas!" };
}
