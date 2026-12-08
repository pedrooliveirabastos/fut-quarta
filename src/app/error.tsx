"use client";

import { TelaEntrada } from "@/components/telas-entrada";
import { buttonClass, cx } from "@/components/ui";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex min-h-dvh w-full flex-col pb-safe">
      <TelaEntrada titulo="Não deu para carregar">
        <p className="tipo-texto mb-6">Confira a internet e tente de novo.</p>
        <button type="button" onClick={() => retry()} className={cx(buttonClass("primary"), "w-full")}>
          Tentar de novo
        </button>
      </TelaEntrada>
    </main>
  );
}
