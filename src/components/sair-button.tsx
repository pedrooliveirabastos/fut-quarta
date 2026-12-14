"use client";

import { useRef } from "react";
import { signOutAction } from "@/app/(auth)/actions";
import { unsubscribeThisDevice } from "./notificacoes";
import { SubmitButton } from "./submit-button";
import { buttonClass, cx } from "./ui";

/** Sair da conta, com confirmação, desligando antes as notificações deste aparelho. */
export function SairButton({ className }: { className: string }) {
  const janela = useRef<HTMLDialogElement>(null);
  const fechar = () => janela.current?.close();

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          janela.current?.showModal();
          // foco na janela: nenhum botão ganha o anel de foco num toque
          janela.current?.focus();
        }}
      >
        Sair
      </button>
      <dialog
        ref={janela}
        tabIndex={-1}
        aria-labelledby="sair-titulo"
        // toque fora da folha também cancela
        onClick={(e) => e.target === e.currentTarget && fechar()}
        className="fixed top-auto bottom-0 mx-auto w-full max-w-[480px] rounded-t-3xl border-x-2 border-t-2 border-musgo bg-branco text-quase-preto backdrop:bg-transparent"
      >
        <div className="px-tela pt-6 pb-safe">
          <h2 id="sair-titulo" className="tipo-tela">
            Sair da conta?
          </h2>
          <p className="tipo-apoio mt-1 text-texto-apoio">Para voltar, é só entrar de novo.</p>
          <form
            action={async () => {
              await unsubscribeThisDevice();
              await signOutAction();
            }}
            className="mt-6 flex flex-col gap-2 pb-6"
          >
            <SubmitButton className="w-full" pendingText="Saindo…">
              Sair
            </SubmitButton>
            <button type="button" className={cx(buttonClass("ghost"), "w-full")} onClick={fechar}>
              Cancelar
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
