"use client";

import { useState } from "react";
import { signOutAction } from "@/app/(auth)/actions";
import { FolhaConfirmacao } from "./folha-confirmacao";
import { unsubscribeThisDevice } from "./notificacoes";
import { SubmitButton } from "./submit-button";
import { buttonClass, cx } from "./ui";

/** Sair da conta, com confirmação, desligando antes as notificações deste aparelho. */
export function SairButton({ className }: { className: string }) {
  const [aberta, setAberta] = useState(false);
  const fechar = () => setAberta(false);

  return (
    <>
      <button type="button" className={className} onClick={() => setAberta(true)}>
        Sair
      </button>
      <FolhaConfirmacao aberta={aberta} onFechar={fechar} titulo="Sair da conta?" texto="Para voltar, é só entrar de novo.">
        <form
          action={async () => {
            await unsubscribeThisDevice();
            await signOutAction();
          }}
          className="flex flex-col gap-2"
        >
          <SubmitButton className="w-full" pendingText="Saindo…">
            Sair
          </SubmitButton>
          <button type="button" className={cx(buttonClass("ghost"), "w-full")} onClick={fechar}>
            Cancelar
          </button>
        </form>
      </FolhaConfirmacao>
    </>
  );
}
