"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { fromZodError, type ActionState } from "@/lib/action-state";
import { newPeladaSchema } from "@/lib/validation/schemas";

export async function createPeladaAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requireAdmin();
  const parsed = newPeladaSchema.safeParse({ day: formData.get("day") });
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("peladas")
    .insert({ group_id: session.groupId, day: parsed.data.day })
    .select("id")
    .single();

  if (error?.code === "23505") {
    return { ok: false, message: "Já existe uma pelada nesse dia. Escolha outra data." };
  }
  if (error || !data) return { ok: false, message: "Não foi possível criar a pelada. Tente de novo." };

  revalidatePath("/");
  redirect(`/peladas/${data.id}`);
}
