"use client";

import { useRef, type ReactNode } from "react";
import { buttonClass, cx } from "./ui";

/**
 * Linha de lista compacta que abre uma folha na base da tela com os detalhes e as
 * ações. Mesmo desenho da confirmação de sair: borda musgo, sem escurecer o fundo.
 */
export function LinhaFolha({
  titulo,
  estado,
  avatar,
  children,
}: {
  titulo: string;
  /** Escrito à direita da linha (ex.: "admin", "sem conta"). */
  estado?: string;
  /** <Avatar> à esquerda do nome. */
  avatar?: ReactNode;
  /** Detalhes e ações, dentro da folha. */
  children: ReactNode;
}) {
  const folha = useRef<HTMLDialogElement>(null);
  const fechar = () => folha.current?.close();

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          folha.current?.showModal();
          // foco na folha: nenhum botão ganha o anel de foco num toque
          folha.current?.focus();
        }}
        className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left"
      >
        {avatar}
        <span className="tipo-texto min-w-0 flex-1 font-semibold break-words">{titulo}</span>
        {estado && <span className="tipo-apoio shrink-0 text-texto-apoio">{estado}</span>}
        <svg viewBox="0 0 12 20" className="h-4 w-2.5 shrink-0 text-musgo" aria-hidden>
          <path d="M2 2L10 10L2 18" fill="none" stroke="currentColor" strokeWidth="3" />
        </svg>
      </button>
      <dialog
        ref={folha}
        tabIndex={-1}
        aria-label={titulo}
        // toque fora da folha também fecha
        onClick={(e) => e.target === e.currentTarget && fechar()}
        className="fixed top-auto bottom-0 mx-auto max-h-[85dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl border-x-2 border-t-2 border-musgo bg-branco text-quase-preto backdrop:bg-transparent"
      >
        <div className="px-tela pt-6 pb-safe">
          <h2 className="tipo-tela break-words">{titulo}</h2>
          <div className="mt-4 flex flex-col gap-4">{children}</div>
          <button type="button" className={cx(buttonClass("ghost"), "mt-6 mb-6 w-full")} onClick={fechar}>
            Fechar
          </button>
        </div>
      </dialog>
    </>
  );
}

/** Um dado na folha: rótulo de apoio e o valor embaixo. */
export function Detalhe({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div>
      <p className="tipo-apoio text-texto-apoio">{rotulo}</p>
      <p className="tipo-texto font-semibold break-words">{children}</p>
    </div>
  );
}
