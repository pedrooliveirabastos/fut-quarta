"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePeladaAdmin, requireSystemAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { fromZodError, pickValues, type ActionState } from "@/lib/action-state";
import { groupNameSchema, newPeladaSchema, uuidSchema } from "@/lib/validation/schemas";

export async function createGroupAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireSystemAdmin();
  const values = pickValues(formData, ["name"]);
  const parsed = groupNameSchema.safeParse(formData.get("name"));
  if (!parsed.success) return { ok: false, fieldErrors: { name: [parsed.error.issues[0].message] }, values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_group", { p_name: parsed.data });
  if (error?.code === "23505") {
    return { ok: false, fieldErrors: { name: ["Já existe uma pelada com esse nome."] }, values };
  }
  if (error || !data) return { ok: false, message: "Não foi possível criar a pelada. Tente de novo.", values };

  revalidatePath("/");
  redirect(`/peladas/${data}`);
}

export async function createDayAction(groupId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await requirePeladaAdmin(uuidSchema.parse(groupId));
  const parsed = newPeladaSchema.safeParse({ day: formData.get("day") });
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("peladas")
    .insert({ group_id: session.groupId, day: parsed.data.day })
    .select("id")
    .single();

  if (error?.code === "23505") {
    return { ok: false, message: "Já existe um fut nesse dia. Escolha outra data." };
  }
  if (error || !data) return { ok: false, message: "Não foi possível criar o dia. Tente de novo." };

  revalidatePath("/", "layout");
  redirect(`/dias/${data.id}`);
}
