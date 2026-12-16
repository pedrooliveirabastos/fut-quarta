"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { requirePeladaAdmin, requireSystemAdmin, requireUser } from "@/lib/auth/session";
import { createUser } from "@/lib/supabase/admin";
import { createPlayer, parsePlayer, playerError } from "@/lib/jornada/players";
import { createClient } from "@/lib/supabase/server";
import { fromZodError, pickValues, type ActionState } from "@/lib/action-state";
import {
  changePasswordSchema,
  displayNameSchema,
  nicknameSchema,
  phoneSchema,
  rulesSchema,
  roleSchema,
  signUpSchema,
  uuidSchema,
} from "@/lib/validation/schemas";

// Regra: TODA action revalida a sessão e o papel no servidor, e o RLS no
// banco é a última barreira. Nunca confie em dados escondidos na tela.

// ------------------------------------------------ link de primeiro acesso ----

export type InviteResult = { ok: boolean; url?: string; message?: string };

/** Gera o link de primeiro acesso de um jogador sem conta. O banco confere se quem pede é admin. */
export async function createInviteAction(userId: string): Promise<InviteResult> {
  await requireUser();
  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("create_player_invite", { p_user_id: uuidSchema.parse(userId) });
  if (error?.code === "42501") return { ok: false, message: "Só o admin gera o link." };
  if (error?.code === "23514") {
    revalidatePath("/", "layout");
    return { ok: false, message: "Esse jogador já está ativo." };
  }
  if (error || !token) {
    console.error("create_player_invite falhou:", error?.message);
    return { ok: false, message: "Não deu para gerar o link. Tente de novo." };
  }
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3100";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return { ok: true, url: `${proto}://${host}/primeiro-acesso/${token}` };
}

/** Cancela o link de primeiro acesso. O banco confere se quem pede é admin. */
export async function revokeInviteAction(userId: string): Promise<InviteResult> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_player_invite", { p_user_id: uuidSchema.parse(userId) });
  if (error?.code === "42501") return { ok: false, message: "Só o admin cancela o link." };
  if (error) {
    console.error("revoke_player_invite falhou:", error.message);
    return { ok: false, message: "Não deu para cancelar o link. Tente de novo." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

// ------------------------------------------------- jogador sem conta ----

/** Admin corrige nome e apelido de quem ainda não tem conta. */
export async function updatePlayerAction(userId: string, rawName: string, rawNickname: string): Promise<InviteResult> {
  await requireUser();
  const player = parsePlayer(rawName, rawNickname);
  if (!player.ok) return player;
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_player", {
    p_user_id: uuidSchema.parse(userId),
    p_name: player.name,
    p_nickname: player.nickname,
  });
  if (error) {
    const known = playerError(error);
    if (known) return known;
    console.error("update_player falhou:", error.message);
    return { ok: false, message: "Não deu para salvar. Tente de novo." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Cria o jogador (sem conta) já vinculado à pelada, fora do dia de fut. */
export async function createGroupPlayerAction(groupId: string, rawName: string, rawNickname: string): Promise<InviteResult> {
  const session = await requirePeladaAdmin(uuidSchema.parse(groupId));
  const supabase = await createClient();
  const created = await createPlayer(supabase, session.groupId, rawName, rawNickname);
  if (!created.ok) return created;
  revalidatePath("/", "layout");
  return { ok: true };
}

// ------------------------------------------------------- admin da pelada ----

export async function setMemberRoleAction(groupId: string, userId: string, role: string): Promise<ActionState> {
  const session = await requirePeladaAdmin(uuidSchema.parse(groupId));
  const uid = uuidSchema.parse(userId);
  const newRole = roleSchema.parse(role);

  const supabase = await createClient();
  const { error } = await supabase
    .from("group_members")
    .update({ role: newRole })
    .eq("group_id", session.groupId)
    .eq("user_id", uid);

  if (error) return memberError(error.code, "Não foi possível alterar o papel. Tente de novo.");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addMemberAction(groupId: string, userId: string): Promise<ActionState> {
  const session = await requirePeladaAdmin(uuidSchema.parse(groupId));
  const supabase = await createClient();
  const { error } = await supabase
    .from("group_members")
    .insert({ group_id: session.groupId, user_id: uuidSchema.parse(userId) });
  // 23505: outro admin já vinculou
  if (error && error.code !== "23505") return { ok: false, message: "Não foi possível adicionar. Tente de novo." };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Tira da pelada. O histórico dele nas partidas continua. */
export async function removeMemberAction(groupId: string, userId: string): Promise<ActionState> {
  const session = await requirePeladaAdmin(uuidSchema.parse(groupId));
  const supabase = await createClient();
  const { error } = await supabase
    .from("group_members")
    .delete()
    .eq("group_id", session.groupId)
    .eq("user_id", uuidSchema.parse(userId));
  if (error) return memberError(error.code, "Não foi possível remover. Tente de novo.");
  revalidatePath("/", "layout");
  return { ok: true };
}

function memberError(code: string, message: string): ActionState {
  if (code === "23514") return { ok: false, message: "A pelada precisa ter pelo menos um admin." };
  if (code === "42501") return { ok: false, message: "Só o admin do sistema pode tirar um admin da pelada." };
  return { ok: false, message };
}

// ------------------------------------------------------ admin do sistema ----

export async function createUserAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireSystemAdmin();
  const values = pickValues(formData, ["displayName", "email"]);
  const parsed = signUpSchema.safeParse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { ...fromZodError(parsed.error), values };

  const result = await createUser(parsed.data);
  if (result === "name_taken") {
    return { ok: false, fieldErrors: { displayName: ["Esse nome ou apelido já existe. Escolha outro."] }, values };
  }
  if (result === "email_taken") return { ok: false, fieldErrors: { email: ["Este e-mail já está cadastrado"] }, values };
  if (result !== "ok") {
    return { ok: false, message: "Não foi possível criar o usuário. Confira a chave do servidor.", values };
  }
  revalidatePath("/usuarios");
  return { ok: true, message: `Usuário ${parsed.data.displayName} criado. Passe a senha provisória para a pessoa.` };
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
    .object({ displayName: displayNameSchema, nickname: nicknameSchema, phone: phoneSchema })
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

type Saved = { ok: boolean; message?: string };
const columns = (rules: z.infer<typeof rulesSchema>) => ({
  duration_min: rules.durationMin,
  // igual à duração das demais = sem duração própria (acompanha se a padrão mudar)
  first_duration_min: rules.firstDurationMin === rules.durationMin ? null : rules.firstDurationMin,
  goal_limit: rules.goalLimit,
  first_goal_limit: rules.firstGoalLimit,
  tie_rule: rules.tieRule,
  goalkeeper_mode: rules.goalkeeperMode,
});

/** Modelo da pelada: vale para os dias criados daqui para frente. */
export async function saveRulesAction(groupId: string, input: unknown): Promise<Saved> {
  const session = await requirePeladaAdmin(uuidSchema.parse(groupId));
  const parsed = rulesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Confira os valores." };

  const supabase = await createClient();
  const { error } = await supabase.from("group_rules").upsert({ group_id: session.groupId, ...columns(parsed.data) });
  if (error) return { ok: false, message: "Não foi possível salvar. Tente de novo." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Regras salvas!" };
}

/** Cópia de um dia, ajustável até a primeira partida. */
export async function saveDayRulesAction(dayId: string, input: unknown): Promise<Saved> {
  const id = uuidSchema.parse(dayId);
  const supabase = await createClient();
  const day = await supabase.from("peladas").select("group_id").eq("id", id).maybeSingle();
  if (!day.data) return { ok: false, message: "Dia não encontrado." };
  await requirePeladaAdmin(day.data.group_id);
  const parsed = rulesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Confira os valores." };

  const { error } = await supabase.from("peladas").update(columns(parsed.data)).eq("id", id);
  if (error?.code === "23514") return { ok: false, message: "O jogo já começou: as regras do dia não mudam mais." };
  if (error) return { ok: false, message: "Não foi possível salvar. Tente de novo." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Regras salvas!" };
}
