import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export type GroupRole = Database["public"]["Enums"]["group_role"];

export type SessionContext = {
  userId: string;
  email: string | null;
  displayName: string;
  /** Cria peladas e usuários, vê e administra todas. */
  isSystemAdmin: boolean;
};

export type PeladaContext = SessionContext & {
  groupId: string;
  groupName: string;
  /** Admin desta pelada (ou admin do sistema). */
  isAdmin: boolean;
};

/**
 * Conta logada (profile = null quando a conta foi removida mas o token ainda
 * vale). Retorna null se não houver sessão. Memoizado por requisição.
 */
export const getAccount = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return null;

  const [profile, system] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
    supabase.rpc("is_system_admin"),
  ]);
  // Falha do banco NÃO é "conta removida": vira a tela de erro com "Tentar de novo".
  const failed = profile.error ?? system.error;
  if (failed) throw new Error("Falha ao carregar o usuário", { cause: failed });

  return {
    userId,
    email: (data.claims.email as string | undefined) ?? null,
    profile: profile.data,
    isSystemAdmin: system.data === true,
  };
});

/**
 * Usuário logado, ou null. Conta sem perfil vai para /conta (mandar para /login
 * criava um loop, porque o proxy devolve quem está logado para "/").
 */
export const getSession = cache(async (): Promise<SessionContext | null> => {
  const account = await getAccount();
  if (!account) return null;
  if (!account.profile) redirect("/conta");
  return {
    userId: account.userId,
    email: account.email,
    displayName: account.profile.display_name,
    isSystemAdmin: account.isSystemAdmin,
  };
});

/** Exige login. Use no topo de páginas e em toda Server Action. */
export async function requireUser(): Promise<SessionContext> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireSystemAdmin(): Promise<SessionContext> {
  const session = await requireUser();
  if (!session.isSystemAdmin) redirect("/");
  return session;
}

/** Pelada visível para o usuário e o papel dele nela. 404 para quem é de fora. */
export const requirePelada = cache(async (groupId: string): Promise<PeladaContext> => {
  const supabase = await createClient();
  const session = await requireUser();
  const [group, membership] = await Promise.all([
    supabase.from("groups").select("id, name").eq("id", groupId).maybeSingle(),
    supabase.from("group_members").select("role").eq("group_id", groupId).eq("user_id", session.userId).maybeSingle(),
  ]);
  const error = group.error ?? membership.error;
  if (error) throw new Error("Falha ao carregar a pelada", { cause: error });
  if (!group.data) notFound();

  return {
    ...session,
    groupId: group.data.id,
    groupName: group.data.name,
    isAdmin: session.isSystemAdmin || membership.data?.role === "admin",
  };
});

/** Exige papel de admin na pelada. (O RLS no banco também barra.) */
export async function requirePeladaAdmin(groupId: string): Promise<PeladaContext> {
  const context = await requirePelada(groupId);
  if (!context.isAdmin) redirect(`/peladas/${context.groupId}`);
  return context;
}
