"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { localInputToIso } from "@/lib/datetime";
import { fromZodError, pickValues, type ActionState } from "@/lib/action-state";
import {
  changePasswordSchema,
  createMatchSchema,
  displayNameSchema,
  playerStatsSchema,
  roleSchema,
  uuidSchema,
} from "@/lib/validation/schemas";

// Regra: TODA action revalida a sessão e o papel no servidor, e o RLS no
// banco é a última barreira. Nunca confie em dados escondidos na tela.

// ---------------------------------------------------------------- admin ----

export async function createMatchAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const result = await createMatch(formData);
  return { ...result, values: pickValues(formData, ["playedAt", "location", "notes"]) };
}

async function createMatch(formData: FormData): Promise<ActionState> {
  const session = await requireAdmin();
  const parsed = createMatchSchema.safeParse({
    playedAt: formData.get("playedAt"),
    location: formData.get("location") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("matches")
    .insert({
      group_id: session.groupId,
      played_at: localInputToIso(parsed.data.playedAt),
      location: parsed.data.location,
      notes: parsed.data.notes,
    })
    .select("id")
    .single();

  if (error || !data) return { ok: false, message: "Não foi possível criar a partida. Tente de novo." };

  revalidatePath("/");
  redirect(`/partidas/${data.id}`);
}

export async function setMatchPlayersAction(matchId: string, formData: FormData): Promise<void> {
  await requireAdmin();
  const id = uuidSchema.parse(matchId);
  const selected = new Set(formData.getAll("players").map((v) => uuidSchema.parse(v)));

  const supabase = await createClient();
  const { data: current } = await supabase.from("match_players").select("user_id").eq("match_id", id);
  const currentIds = new Set((current ?? []).map((r) => r.user_id));

  const toAdd = [...selected].filter((u) => !currentIds.has(u));
  const toRemove = [...currentIds].filter((u) => !selected.has(u));

  if (toAdd.length) {
    await supabase.from("match_players").insert(toAdd.map((user_id) => ({ match_id: id, user_id })));
  }
  if (toRemove.length) {
    await supabase.from("match_players").delete().eq("match_id", id).in("user_id", toRemove);
  }
  revalidatePath(`/partidas/${id}`);
}

export async function setMatchStatusAction(matchId: string, status: "open" | "closed"): Promise<void> {
  await requireAdmin();
  const id = uuidSchema.parse(matchId);
  const newStatus = z.enum(["open", "closed"]).parse(status);
  const supabase = await createClient();
  await supabase.from("matches").update({ status: newStatus }).eq("id", id);
  revalidatePath(`/partidas/${id}`);
  revalidatePath("/");
}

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

export async function saveMyStatsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireUser();
  const parsed = playerStatsSchema.safeParse({
    matchId: formData.get("matchId"),
    goals: formData.get("goals"),
    assists: formData.get("assists"),
  });
  if (!parsed.success) return fromZodError(parsed.error);

  const { matchId, goals, assists } = parsed.data;
  const supabase = await createClient();

  // user_id SEMPRE vem da sessão, nunca do formulário.
  // Update-then-insert (em vez de upsert) para não precisar de permissão de
  // UPDATE nas colunas de chave.
  const updated = await supabase
    .from("player_stats")
    .update({ goals, assists })
    .eq("match_id", matchId)
    .eq("user_id", session.userId)
    .select("match_id");

  let error = updated.error;
  if (!error && (updated.data ?? []).length === 0) {
    ({ error } = await supabase
      .from("player_stats")
      .insert({ match_id: matchId, user_id: session.userId, goals, assists }));
  }

  if (error) {
    return {
      ok: false,
      message:
        error.code === "42501"
          ? "Partida fechada ou você não está escalado nela. Fale com um admin."
          : "Não foi possível salvar. Tente de novo.",
    };
  }
  revalidatePath(`/partidas/${matchId}`);
  return { ok: true, message: "Estatísticas salvas!" };
}

export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireUser();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return fromZodError(parsed.error);
  if (!session.email) return { ok: false, message: "Conta sem e-mail cadastrado. Fale com um admin." };

  const supabase = await createClient();

  // Reautentica com a senha atual: quem pegar uma sessão aberta não troca a senha.
  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email: session.email,
    password: parsed.data.currentPassword,
  });
  if (reauthError) {
    if (reauthError.status === 429) return { ok: false, message: "Muitas tentativas. Aguarde alguns minutos." };
    return { ok: false, fieldErrors: { currentPassword: ["Senha atual incorreta"] } };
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
  const session = await requireUser();
  const parsed = z
    .object({ displayName: displayNameSchema })
    .safeParse({ displayName: formData.get("displayName") });
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: parsed.data.displayName })
    .eq("id", session.userId);

  if (error) return { ok: false, message: "Não foi possível salvar. Tente de novo." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Perfil atualizado!" };
}
