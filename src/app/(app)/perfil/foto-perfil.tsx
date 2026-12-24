"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { FormMessage } from "@/components/ui";
import { removeAvatarAction, saveAvatarAction } from "./foto-actions";

const MAX_ORIGINAL = 12 * 1024 * 1024;

/** Recorta o centro em quadrado e reduz para `lado` px, em JPEG. */
async function reduzir(imagem: ImageBitmap, lado: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = lado;
  canvas.height = lado;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas indisponível");
  const corte = Math.min(imagem.width, imagem.height);
  // PNG com fundo transparente vira JPEG: fundo branco no lugar do preto
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, lado, lado);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(imagem, (imagem.width - corte) / 2, (imagem.height - corte) / 2, corte, corte, 0, 0, lado, lado);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
  if (!blob) throw new Error("não gerou a imagem");
  return blob;
}

/**
 * Foto do perfil: o aparelho recorta e reduz (3 a 10 MB viram uns 30 KB) e só então envia.
 * Só o próprio jogador troca a sua foto.
 */
export function FotoPerfil({ userId, version, name }: { userId: string; version: number | null; name: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function escolher(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    if (!file.type.startsWith("image/") || file.size > MAX_ORIGINAL) {
      setError("Escolha uma foto de até 12 MB.");
      return;
    }
    setBusy(true);
    try {
      // "from-image": respeita a rotação que o celular gravou na foto
      const imagem = await createImageBitmap(file, { imageOrientation: "from-image" });
      const [p96, p256] = await Promise.all([reduzir(imagem, 96), reduzir(imagem, 256)]);
      imagem.close();
      const form = new FormData();
      form.set("p96", new File([p96], "96.jpg", { type: "image/jpeg" }));
      form.set("p256", new File([p256], "256.jpg", { type: "image/jpeg" }));
      const result = await saveAvatarAction(form);
      if (!result.ok) setError(result.message);
      else router.refresh();
    } catch {
      setError("Não consegui abrir essa imagem. Tente outra foto.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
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
    </div>
  );
}
