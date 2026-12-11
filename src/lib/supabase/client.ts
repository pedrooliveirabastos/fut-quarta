import { createBrowserClient } from "@supabase/ssr";
import { env } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Cliente Supabase do navegador. Usado só para o Realtime (avisos de mudança):
 * leitura e escrita continuam no servidor. A sessão vem dos mesmos cookies, e o
 * RLS vale igual. O @supabase/ssr já devolve uma instância única no navegador.
 */
export function createClient() {
  return createBrowserClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}
