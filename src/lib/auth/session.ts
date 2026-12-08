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
 * Conta logada e o vínculo com o grupo (null = fora de qualquer grupo).
 * Retorna null se não houver sessão válida. Memoizado por requisição.
 */
export const getAccount = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return null;

  // Grupo atual: por enquanto, o grupo padrão (preparado para multi-grupo).
  const { data: membership, error: membershipError } = await supabase
    .from("group_members")
    .select("role, group:groups!inner(id, name, is_default), profile:profiles!inner(display_name)")
    .eq("user_id", userId)
    .order("is_default", { referencedTable: "groups", ascending: false })
    .limit(1)
    .maybeSingle();

  // Falha do banco NÃO é "sem grupo": vira a tela de erro com "Tentar de novo".
  if (membershipError) throw new Error("Falha ao carregar o grupo do usuário", { cause: membershipError });

  return { userId, email: (data.claims.email as string | undefined) ?? null, membership };
});

/**
 * Usuário logado + grupo atual + papel. Retorna null se não houver sessão.
 * Logado mas fora de qualquer grupo vai para /sem-grupo (mandar para /login
 * criava um loop, porque o proxy devolve quem está logado para "/").
 */
export const getSession = cache(async (): Promise<SessionContext | null> => {
  const account = await getAccount();
  if (!account) return null;
  const { userId, email, membership } = account;
  if (!membership) redirect("/sem-grupo");

  return {
    userId,
    email,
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
