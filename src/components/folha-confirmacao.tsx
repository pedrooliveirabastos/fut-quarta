"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * Folha de confirmação na base da tela (borda musgo, sem escurecer o fundo). É o padrão
 * para confirmar uma saída ou um envio: título, uma frase e as ações, que vêm como filhos
 * (um botão principal e um secundário). Toque fora, Esc e "voltar" fecham.
 */
export function FolhaConfirmacao({
  aberta,
  onFechar,
  titulo,
  texto,
  children,
}: {
  aberta: boolean;
  onFechar: () => void;
  titulo: string;
  texto?: ReactNode;
  children: ReactNode;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  const tituloId = useId();

  useEffect(() => {
    const dialog = janela.current;
    if (!dialog) return;
    if (aberta && !dialog.open) {
      dialog.showModal();
      // foco na folha: nenhum botão ganha o anel de foco num toque
      dialog.focus();
    } else if (!aberta && dialog.open) {
      dialog.close();
    }
  }, [aberta]);

  return (
    <dialog
      ref={janela}
      tabIndex={-1}
      aria-labelledby={tituloId}
      // Esc e o fechamento pelo navegador também avisam quem controla a folha
      onClose={onFechar}
      // toque fora da folha também fecha
      onClick={(e) => e.target === e.currentTarget && onFechar()}
      className="fixed top-auto bottom-0 mx-auto max-h-[90dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl border-x-2 border-t-2 border-musgo bg-branco text-quase-preto backdrop:bg-transparent"
    >
      <div className="px-tela pt-6 pb-safe">
        <h2 id={tituloId} className="tipo-tela">
          {titulo}
        </h2>
        {texto && <p className="tipo-apoio mt-1 text-texto-apoio">{texto}</p>}
        <div className="mt-6 flex flex-col gap-2 pb-6">{children}</div>
      </div>
    </dialog>
  );
}
