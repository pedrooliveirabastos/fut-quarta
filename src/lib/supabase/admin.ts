import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import type { Database } from "./database.types";

// ÚNICO uso da secret key, que ignora o RLS. O cliente privilegiado não é
// exportado: só estas duas consultas. Não adicione outras sem necessidade.
function privileged() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) {
    console.error("SUPABASE_SECRET_KEY não configurada: login por nome desativado.");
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
