"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: boolean; message?: string };

const FALHA: Result = { ok: false, message: "Não deu certo. Tente de novo." };
// o aparelho reduz a foto antes de enviar: 96 px ≈ 5 KB e 256 px ≈ 25 KB; o limite é folga
const MAX_BYTES = 90 * 1024;

/** JPEG começa sempre com FF D8 FF: confere o conteúdo, não só o que o aparelho diz ser. */
async function ehJpeg(file: File) {
  if (file.size === 0 || file.size > MAX_BYTES) return false;
  const [a, b, c] = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  return a === 0xff && b === 0xd8 && c === 0xff;
}

/**
 * Grava a foto do próprio usuário: as duas versões já reduzidas no aparelho (96 e 256 px).
 * Só quem tem conta tem foto; o caminho vem da sessão, nunca do que o aparelho mandar.
 */
export async function saveAvatarAction(formData: FormData): Promise<Result> {
  const session = await requireUser();
  const pequena = formData.get("p96");
  const grande = formData.get("p256");
  if (!(pequena instanceof File) || !(grande instanceof File) || !(await ehJpeg(pequena)) || !(await ehJpeg(grande))) {
    return { ok: false, message: "Não consegui usar essa imagem. Escolha outra foto." };
  }

  const supabase = await createClient();
  const bucket = supabase.storage.from("avatares");
  const options = { upsert: true, contentType: "image/jpeg", cacheControl: "31536000" };
  const [a, b] = await Promise.all([
    bucket.upload(`${session.userId}/96.jpg`, pequena, options),
    bucket.upload(`${session.userId}/256.jpg`, grande, options),
  ]);
  if (a.error || b.error) {
    console.error("avatar: falha ao enviar", a.error ?? b.error);
    return FALHA;
  }

  // sobe a versão: o endereço da imagem muda e os aparelhos baixam a nova
  const atual = await supabase.from("profiles").select("avatar_v").eq("id", session.userId).single();
  if (atual.error) return FALHA;
  const { error } = await supabase
    .from("profiles")
    .update({ avatar_v: (atual.data.avatar_v ?? 0) + 1 })
    .eq("id", session.userId);
  if (error) {
    console.error("avatar: falha ao gravar a versão", error);
    return FALHA;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Tira a foto: apaga os arquivos e volta para as iniciais. */
export async function removeAvatarAction(): Promise<Result> {
  const session = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ avatar_v: null }).eq("id", session.userId);
  if (error) {
    console.error("avatar: falha ao limpar a versão", error);
    return FALHA;
  }
  // a foto já deixou de aparecer; apagar os arquivos é a faxina (se falhar, não atrapalha)
  const removed = await supabase.storage.from("avatares").remove([`${session.userId}/96.jpg`, `${session.userId}/256.jpg`]);
  if (removed.error) console.error("avatar: arquivos não apagados", removed.error);
  revalidatePath("/", "layout");
  return { ok: true };
}
