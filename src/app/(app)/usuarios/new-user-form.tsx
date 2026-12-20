"use client";

import { useActionState, useState } from "react";
import { FolhaConfirmacao } from "@/components/folha-confirmacao";
import { SubmitButton } from "@/components/submit-button";
import { buttonClass, Field, FormMessage } from "@/components/ui";
import { initialActionState } from "@/lib/action-state";
import { createUserAction } from "../actions";

function NewUserForm({ onFechar }: { onFechar: () => void }) {
  const [state, action] = useActionState(createUserAction, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field
        label="Nome"
        name="displayName"
        maxLength={40}
        required
        autoComplete="off"
        defaultValue={state.ok ? "" : state.values?.displayName}
        errors={state.fieldErrors?.displayName}
      />
      <Field
        label="E-mail"
        name="email"
        type="email"
        required
        autoComplete="off"
        defaultValue={state.ok ? "" : state.values?.email}
        errors={state.fieldErrors?.email}
      />
      <Field
        label="Senha provisória"
        name="password"
        type="text"
        required
        autoComplete="off"
        hint="Mínimo 8, com letras e números. A pessoa troca no Perfil."
        errors={state.fieldErrors?.password}
      />
      <FormMessage ok={state.ok} message={state.message} />
      <SubmitButton pendingText="Criando…">Criar usuário</SubmitButton>
      <button type="button" onClick={onFechar} className={buttonClass("ghost")}>
        {state.ok ? "Fechar" : "Cancelar"}
      </button>
    </form>
  );
}

/**
 * Botão fixo no rodapé da lista que abre a folha de novo usuário. A folha só monta o
 * formulário aberta, então cada abertura começa limpa. Ao criar, a Server Action
 * revalida a página: a lista recarrega com o filtro do endereço (?q=) e o novo usuário
 * já aparece.
 */
export function NovoUsuario() {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAberta(true)} className={buttonClass("primary") + " w-full"}>
        Criar usuário
      </button>
      <FolhaConfirmacao aberta={aberta} onFechar={() => setAberta(false)} titulo="Novo usuário">
        {aberta && <NewUserForm onFechar={() => setAberta(false)} />}
      </FolhaConfirmacao>
    </>
  );
}
