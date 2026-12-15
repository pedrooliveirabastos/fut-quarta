"use client";

import { useState, useTransition } from "react";
import { createInviteAction } from "@/app/(app)/actions";
import { buttonClass, campoClass, cx } from "@/components/ui";

/**
 * Link de primeiro acesso de um jogador sem conta. O admin gera, copia e manda
 * pelo WhatsApp. O link vale 7 dias e só funciona uma vez.
 */
export function InviteLink({ userId, name }: { userId: string; name: string }) {
  const [pending, startTransition] = useTransition();
  const [url, setUrl] = useState<string>();
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState(false);

  const generate = () =>
    startTransition(async () => {
      setError(undefined);
      setCopied(false);
      const res = await createInviteAction(userId);
      if (res.ok && res.url) setUrl(res.url);
      else setError(res.message ?? "Não deu para gerar o link.");
    });

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setError("Não deu para copiar. Selecione o link e copie.");
    }
  };

  return (
    <div className="flex flex-col gap-2 pb-3">
      {url ? (
        <>
          <div className="flex gap-2">
            <input
              readOnly
              value={url}
              aria-label={`Link de primeiro acesso de ${name}`}
              onFocus={(e) => e.currentTarget.select()}
              className={cx(campoClass, "min-w-0 flex-1 border-texto-apoio")}
            />
            <button type="button" onClick={copy} className={buttonClass("compact")}>
              {copied ? "Copiado" : "Copiar"}
            </button>
          </div>
          <p className="tipo-apoio text-texto-apoio">Vale por 7 dias e só abre uma vez. Quem abrir escolhe e-mail e senha.</p>
        </>
      ) : null}
      <div>
        <button type="button" disabled={pending} onClick={generate} className={buttonClass("compact")} aria-label={`${url ? "Gerar outro link" : "Gerar link"} para ${name}`}>
          {pending ? "Gerando…" : url ? "Gerar outro link" : "Gerar link"}
        </button>
      </div>
      {error && <p role="alert" className="tipo-apoio font-semibold">{error}</p>}
    </div>
  );
}
