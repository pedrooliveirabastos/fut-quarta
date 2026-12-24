"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { FormMessage } from "@/components/ui";
import type { Corte } from "@/lib/foto";
import { removeAvatarAction, saveAvatarAction } from "./foto-actions";
import { desenharCorte, RecortarFoto } from "./recortar-foto";

const MAX_ORIGINAL = 12 * 1024 * 1024;

/** Recorta `corte` da imagem, reduz para `lado` px e gera o JPEG. */
async function reduzir(imagem: ImageBitmap, corte: Corte, lado: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = lado;
  canvas.height = lado;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas indisponível");
  desenharCorte(ctx, imagem, corte, lado);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
  if (!blob) throw new Error("não gerou a imagem");
  return blob;
}

/**
 * Foto do perfil: a pessoa escolhe a imagem e ajusta o enquadramento; o aparelho recorta e reduz
 * (3 a 10 MB viram uns 30 KB) e só então envia.
 * Só o próprio jogador troca a sua foto.
 */
export function FotoPerfil({ userId, version, name }: { userId: string; version: number | null; name: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const [imagem, setImagem] = useState<ImageBitmap | null>(null);

  function fechar() {
    imagem?.close();
    setImagem(null);
  }

  // 1º passo: abre a imagem e mostra a tela de ajuste (nada é enviado ainda)
  async function escolher(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    if (!file.type.startsWith("image/") || file.size > MAX_ORIGINAL) {
      setError("Escolha uma foto de até 12 MB.");
      return;
    }
    try {
      // "from-image": respeita a rotação que o celular gravou na foto
      setImagem(await createImageBitmap(file, { imageOrientation: "from-image" }));
    } catch {
      setError("Não consegui abrir essa imagem. Tente outra foto.");
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  // 2º passo: com o enquadramento escolhido, reduz e envia
  async function enviar(corte: Corte) {
    if (!imagem) return;
    setBusy(true);
    try {
      const [p96, p256] = await Promise.all([reduzir(imagem, corte, 96), reduzir(imagem, corte, 256)]);
      const form = new FormData();
      form.set("p96", new File([p96], "96.jpg", { type: "image/jpeg" }));
      form.set("p256", new File([p256], "256.jpg", { type: "image/jpeg" }));
      const result = await saveAvatarAction(form);
      if (!result.ok) setError(result.message);
      else {
        fechar();
        router.refresh();
      }
    } catch {
      setError("Não consegui preparar essa imagem. Tente outra foto.");
    } finally {
      setBusy(false);
    }
  }

  async function remover() {
    setError(undefined);
    setBusy(true);
    const result = await removeAvatarAction();
    setBusy(false);
    if (!result.ok) setError(result.message);
    else router.refresh();
  }

  const botao = "tipo-apoio min-h-toque font-semibold underline underline-offset-4 disabled:opacity-60";
  return (
    <div className="flex flex-col items-start">
      <Avatar userId={userId} version={version} name={name} size="lg" className="border-0" />
      <div className="mt-1 flex gap-4">
        <button type="button" disabled={busy} className={botao} onClick={() => input.current?.click()}>
          {busy ? "Enviando…" : version ? "Trocar foto" : "Adicionar foto"}
        </button>
        {version && !busy && (
          <button type="button" className={botao} onClick={remover}>
            Remover foto
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Escolher foto de perfil" onChange={(e) => escolher(e.target.files?.[0])} />
      <FormMessage message={error} />
      {imagem && <RecortarFoto imagem={imagem} pending={busy} onConfirm={enviar} onCancel={fechar} />}
    </div>
  );
}
