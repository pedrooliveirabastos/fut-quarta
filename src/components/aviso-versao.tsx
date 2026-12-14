"use client";

import { useEffect, useRef, useState } from "react";
import { buttonClass, cx } from "./ui";

// Versão deste app aberto, gravada no build (next.config.ts).
const VERSAO_ABERTA = process.env.NEXT_PUBLIC_APP_VERSION;
const INTERVALO_MS = 5 * 60 * 1000;

/**
 * Avisa quando um deploy novo foi para o ar enquanto o app estava aberto (o PWA
 * fica vivo em segundo plano no celular). Confere ao abrir, ao voltar para o
 * app e a cada 5 minutos com ele na tela. "Agora não" esconde até a próxima vez
 * que a pessoa voltar ao app.
 */
export function AvisoVersao() {
  const [aberto, setAberto] = useState(false);
  const dispensado = useRef(false);
  const folha = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let ativo = true;

    async function conferir() {
      if (document.visibilityState !== "visible" || dispensado.current) return;
      try {
        const res = await fetch("/api/versao", { cache: "no-store" });
        if (!res.ok) return;
        const { version } = (await res.json()) as { version?: string };
        if (ativo && version && version !== VERSAO_ABERTA) setAberto(true);
      } catch {
        // sem rede: confere de novo na próxima vez
      }
    }

    const aoVoltar = () => {
      if (document.visibilityState !== "visible") return;
      dispensado.current = false;
      void conferir();
    };

    const primeira = setTimeout(conferir, 0);
    const id = setInterval(conferir, INTERVALO_MS);
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      ativo = false;
      clearTimeout(primeira);
      clearInterval(id);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, []);

  useEffect(() => {
    // foco na folha: o leitor de tela anuncia o título, e nenhum botão ganha o
    // anel de foco num toque
    if (aberto) folha.current?.focus();
  }, [aberto]);

  if (!aberto) return null;

  return (
    // camada sem cor sobre a tela: segura os toques enquanto a folha está aberta
    <div className="fixed inset-0 z-30 flex items-end">
      <div
        ref={folha}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="aviso-versao-titulo"
        className="mx-auto w-full max-w-[480px] rounded-t-3xl border-x-2 border-t-2 border-musgo bg-branco px-tela pt-6 pb-safe text-quase-preto"
      >
        <h2 id="aviso-versao-titulo" className="tipo-tela">
          Versão nova no ar
        </h2>
        <p className="tipo-apoio mt-1 text-texto-apoio">Atualize para ver as últimas mudanças.</p>
        <div className="mt-6 flex flex-col gap-2 pb-6">
          <button type="button" className={cx(buttonClass("primary"), "w-full")} onClick={() => window.location.reload()}>
            Atualizar agora
          </button>
          <button
            type="button"
            className={cx(buttonClass("ghost"), "w-full")}
            onClick={() => {
              dispensado.current = true;
              setAberto(false);
            }}
          >
            Agora não
          </button>
        </div>
      </div>
    </div>
  );
}
