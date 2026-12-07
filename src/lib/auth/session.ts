import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export type GroupRole = Database["public"]["Enums"]["group_role"];

export type SessionContext = {
  userId: string;
  email: string | null;
  displayName: string;
  groupId: string;
  groupName: string;
  role: GroupRole;
  isAdmin: boolean;
};

/**
 * Usuário logado + grupo atual + papel. Memoizado por requisição.
 * Retorna null se não houver sessão válida.
 */
export const getSession = cache(async (): Promise<SessionContext | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return null;

  // Grupo atual: por enquanto, o grupo padrão (preparado para multi-grupo).
  const { data: membership } = await supabase
    .from("group_members")
    .select("role, group:groups!inner(id, name, is_default), profile:profiles!inner(display_name)")
    .eq("user_id", userId)
    .order("is_default", { referencedTable: "groups", ascending: false })
    .limit(1)
    .maybeSingle();

  if (!membership) return null;

  return {
    userId,
    email: (data.claims.email as string | undefined) ?? null,
    displayName: membership.profile.display_name,
    groupId: membership.group.id,
    groupName: membership.group.name,
    role: membership.role,
    isAdmin: membership.role === "admin",
  };
});

/** Exige login. Use no topo de páginas e em toda Server Action. */
export async function requireUser(): Promise<SessionContext> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

/** Exige papel admin no grupo atual. (O RLS no banco também barra.) */
export async function requireAdmin(): Promise<SessionContext> {
  const session = await requireUser();
  if (!session.isAdmin) redirect("/");
  return session;
}
