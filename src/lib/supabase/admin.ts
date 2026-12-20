import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import type { Database } from "./database.types";

// ÚNICO uso da secret key, que ignora o RLS. O cliente privilegiado não é
// exportado: só as operações abaixo. Não adicione outras sem necessidade.
function privileged() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) {
    console.error("SUPABASE_SECRET_KEY não configurada: login por nome, criação de usuários e notificações desativados.");
    return null;
  }
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** E-mail da conta com esse nome; null se não existe; undefined se não deu para consultar. */
export async function emailForName(name: string): Promise<string | null | undefined> {
  const client = privileged();
  if (!client) return undefined;
  const { data, error } = await client.rpc("login_email", { p_name: name });
  if (error) {
    console.error("login_email falhou:", error.message);
    return undefined;
  }
  return data ?? null;
}

/** Só melhora a mensagem; quem garante o nome único é o índice no banco. */
export async function isNameTaken(name: string): Promise<boolean> {
  const client = privileged();
  if (!client) return false;
  const { data } = await client.rpc("display_name_taken", { p_name: name });
  return data === true;
}

/** Conta criada pelo admin do sistema (quem chama confere o papel). */
export async function createUser(input: {
  displayName: string;
  email: string;
  password: string;
}): Promise<"ok" | "name_taken" | "email_taken" | "failed"> {
  const client = privileged();
  if (!client) return "failed";
  if (await isNameTaken(input.displayName)) return "name_taken";
  const { error } = await client.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { display_name: input.displayName },
  });
  if (!error) return "ok";
  if (error.code === "email_exists" || error.code === "user_already_exists") return "email_taken";
  console.error("createUser falhou:", error.message);
  return "failed";
}

/** Quem o link de primeiro acesso convida; null se o link não vale (inexistente, vencido ou já usado). */
export async function inviteInfo(
  token: string,
): Promise<{ userId: string; displayName: string; nickname: string } | null | undefined> {
  const client = privileged();
  if (!client) return undefined;
  const { data, error } = await client.rpc("player_invite_info", { p_token: token });
  if (error) {
    console.error("player_invite_info falhou:", error.message);
    return undefined;
  }
  const row = data[0];
  return row ? { userId: row.user_id, displayName: row.display_name, nickname: row.nickname } : null;
}

/**
 * Ativa o jogador: cria a conta com o MESMO id do perfil (o gatilho do banco marca o perfil como
 * ativo e apaga o convite). Quem chama confere o link antes.
 */
export async function activatePlayer(input: {
  userId: string;
  email: string;
  password: string;
}): Promise<"ok" | "email_taken" | "weak_password" | "failed"> {
  const client = privileged();
  if (!client) return "failed";
  const { error } = await client.auth.admin.createUser({
    id: input.userId,
    email: input.email,
    password: input.password,
    email_confirm: true,
  });
  if (!error) return "ok";
  if (error.code === "email_exists") return "email_taken";
  if (error.code === "weak_password") return "weak_password";
  console.error("activatePlayer falhou:", error.message);
  return "failed";
}

/** Notificações vencidas, uma linha por aparelho. O banco já as marca como enviadas. */
export async function claimNotifications(peladaId?: string) {
  const client = privileged();
  if (!client) return [];
  const { data, error } = await client.rpc("claim_notifications", { p_pelada_id: peladaId });
  if (error) {
    console.error("claim_notifications falhou:", error.message);
    return [];
  }
  return data;
}

/** Quem ainda não foi avisado de que está na lista do dia, uma linha por aparelho. */
export async function claimDayStart(peladaId: string) {
  const client = privileged();
  if (!client) return [];
  const { data, error } = await client.rpc("claim_day_start", { p_pelada_id: peladaId });
  if (error) {
    console.error("claim_day_start falhou:", error.message);
    return [];
  }
  return data;
}

/** Aparelho que o serviço de push diz não existir mais. */
export async function dropPushSubscription(endpoint: string): Promise<void> {
  const client = privileged();
  if (!client) return;
  const { error } = await client.from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) console.error("Falha ao remover aparelho:", error.message);
}
