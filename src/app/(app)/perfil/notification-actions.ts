"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const subscription = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export async function savePushSubscriptionAction(input: unknown): Promise<boolean> {
  await requireUser();
  const parsed = subscription.safeParse(input);
  if (!parsed.success) return false;
  const { endpoint, keys } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: endpoint,
    p_p256dh: keys.p256dh,
    p_auth: keys.auth,
  });
  if (error) console.error("save_push_subscription falhou:", error.message);
  return !error;
}

export async function removePushSubscriptionAction(endpoint: string): Promise<void> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_push_subscription", { p_endpoint: z.string().max(1000).parse(endpoint) });
  if (error) console.error("delete_push_subscription falhou:", error.message);
}
