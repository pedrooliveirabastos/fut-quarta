"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FormMessage } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { initialActionState } from "@/lib/action-state";
import { formatDayLong } from "@/lib/datetime";
import { createDayAction } from "../../actions";

export function NewDayForm({ groupId, suggested }: { groupId: string; suggested: string }) {
  const [state, action] = useActionState(createDayAction.bind(null, groupId), initialActionState);
  const [day, setDay] = useState(suggested);

  return (
    <form action={action} className="flex flex-1 flex-col gap-6">
      <div>
        <p className="tipo-apoio mb-2 text-texto-apoio">Data</p>
        <div className="flex min-h-20 items-center justify-between gap-4 rounded-2xl border-2 border-musgo px-5">
          <span className="tipo-botao">{formatDayLong(day)}</span>
          {/* o seletor de data do celular fica invisível por cima de "Trocar" */}
          <span className="relative flex min-h-toque items-center rounded-sm has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-quase-preto">
            <span className="tipo-texto font-semibold text-musgo underline underline-offset-4" aria-hidden>
              Trocar
            </span>
            <input
              type="date"
              name="day"
              aria-label="Trocar data"
              value={day}
              min="2020-01-01"
              max="2100-12-31"
              required
              onChange={(e) => e.target.value && setDay(e.target.value)}
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker();
                } catch {
                  // navegador sem showPicker abre o seletor sozinho
                }
              }}
              className="absolute inset-0 w-full cursor-pointer opacity-0"
            />
          </span>
        </div>
        <p className="tipo-apoio mt-2 text-texto-apoio">
          Sugerimos a próxima quarta. Toque em trocar para escolher outro dia.
        </p>
      </div>

      <div className="mt-auto flex flex-col items-center gap-3">
        <FormMessage ok={state.ok} message={state.message ?? state.fieldErrors?.day?.[0]} />
        <SubmitButton className="w-full" pendingText="Criando…">
          Criar dia
        </SubmitButton>
        <Link href={`/peladas/${groupId}`} className="tipo-texto flex min-h-toque items-center underline underline-offset-4">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
