"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { Calendario } from "@/components/calendario";
import { FormMessage } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { initialActionState } from "@/lib/action-state";
import { formatDayLong } from "@/lib/datetime";
import { createDayAction } from "../../actions";

export function NewDayForm({
  groupId,
  suggested,
  today,
  taken,
}: {
  groupId: string;
  suggested: string;
  today: string;
  taken: string[];
}) {
  const [state, action] = useActionState(createDayAction.bind(null, groupId), initialActionState);
  const [day, setDay] = useState(suggested);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <form action={action} className="flex flex-1 flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="tipo-apoio text-texto-apoio">Data</p>
        <input type="hidden" name="day" value={day} />
        <button
          ref={trigger}
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-20 items-center justify-between gap-4 rounded-2xl border-2 border-musgo px-5 text-left"
        >
          <span className="tipo-botao">{formatDayLong(day)}</span>
          <span className="tipo-texto font-semibold text-musgo underline underline-offset-4">{open ? "Fechar" : "Trocar"}</span>
        </button>
        {open && (
          <Calendario
            value={day}
            today={today}
            taken={taken}
            onChange={(chosen) => {
              setDay(chosen);
              setOpen(false);
              trigger.current?.focus();
            }}
          />
        )}
        <p className="tipo-apoio text-texto-apoio">Sugerimos a próxima quarta. Toque em trocar para escolher outro dia.</p>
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
