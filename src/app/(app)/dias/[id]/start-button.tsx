"use client";

import { useState } from "react";
import { Colete, teamName } from "@/components/colete";
import { Chip } from "@/components/chip";
import { FolhaConfirmacao } from "@/components/folha-confirmacao";
import { buttonClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { startNextGameAction } from "./actions";

type Teams = [number, number];

/**
 * Começa a próxima partida. O confronto vem sugerido (quem ganha fica, o resto segue a fila),
 * mas o admin pode trocar os dois times antes de começar: a primeira partida não precisa ser
 * Time 1 x Time 2, e a fila das seguintes parte do que for jogado.
 */
export function StartButton({
  peladaId,
  label,
  teamCount,
  suggested,
  mostrarConfronto = true,
}: {
  peladaId: string;
  label: string;
  teamCount: number;
  suggested: Teams;
  /** false quando a tela já mostra o confronto sugerido */
  mostrarConfronto?: boolean;
}) {
  const { run, pending, error } = useAction();
  const [chosen, setChosen] = useState<Teams | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Teams>(suggested);
  const teams = chosen ?? suggested;
  const options = Array.from({ length: teamCount }, (_, i) => i + 1);
  const same = draft[0] === draft[1];

  return (
    <div className="flex flex-col gap-2">
      <FormMessage message={error} />
      {(mostrarConfronto || chosen) && (
        <p className="tipo-apoio flex items-center justify-center gap-2 text-center font-semibold">
          <Colete team={teams[0]} />
          {teamName(teams[0])} x {teamName(teams[1])}
          <Colete team={teams[1]} />
        </p>
      )}
      <button
        type="button"
        disabled={pending}
        className={cx(buttonClass("primary"), "w-full")}
        onClick={() =>
          run(() => startNextGameAction(peladaId, chosen ?? undefined))
        }
      >
        {pending ? "Aguarde…" : label}
      </button>
      <button
        type="button"
        disabled={pending}
        className={cx(buttonClass("ghost"), "w-full")}
        onClick={() => {
          setDraft(teams);
          setOpen(true);
        }}
      >
        Alterar times em campo
      </button>

      <FolhaConfirmacao
        aberta={open}
        onFechar={() => setOpen(false)}
        titulo="Times em campo"
        texto="Escolha quem joga a próxima partida."
      >
        {([0, 1] as const).map((side) => (
          <fieldset key={side} className="flex flex-col gap-2">
            <legend className="tipo-apoio mb-2 font-semibold">
              {side === 0 ? "Primeiro time" : "Segundo time"}
            </legend>
            <div className="flex flex-wrap gap-2">
              {options.map((t) => (
                <Chip
                  key={t}
                  selected={draft[side] === t}
                  onClick={() =>
                    setDraft((d) => (side === 0 ? [t, d[1]] : [d[0], t]))
                  }
                >
                  {teamName(t)}
                </Chip>
              ))}
            </div>
          </fieldset>
        ))}
        {same && (
          <p className="tipo-apoio font-semibold">
            Escolha dois times diferentes.
          </p>
        )}
        <button
          type="button"
          disabled={same}
          className={cx(buttonClass("primary"), "w-full")}
          onClick={() => {
            // volta a sugerida quando o admin escolhe o mesmo confronto
            setChosen(
              draft[0] === suggested[0] && draft[1] === suggested[1]
                ? null
                : draft,
            );
            setOpen(false);
          }}
        >
          Usar estes times
        </button>
        <button
          type="button"
          className={cx(buttonClass("ghost"), "w-full")}
          onClick={() => setOpen(false)}
        >
          Cancelar
        </button>
      </FolhaConfirmacao>
    </div>
  );
}
