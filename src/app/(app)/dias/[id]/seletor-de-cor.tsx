"use client";

import { useState } from "react";
import { teamName } from "@/components/colete";
import { FolhaConfirmacao } from "@/components/folha-confirmacao";
import { buttonClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { corDoTime, PALETA, type CorKey } from "@/lib/jornada/cores";
import { setTeamColorAction } from "./actions";
import { useCoresDoDia } from "./cores-do-dia";

/** Botão "Cor" de um time: abre a paleta de coletes. Só o admin vê. */
export function SeletorDeCor({ peladaId, team }: { peladaId: string; team: number }) {
  const cores = useCoresDoDia();
  const [aberta, setAberta] = useState(false);
  const { run, pending, error } = useAction();
  const atual = corDoTime(cores, team);

  return (
    <>
      <button type="button" className="tipo-apoio min-h-toque font-semibold text-musgo underline underline-offset-4" aria-label={`Trocar a cor do ${teamName(team)}`} onClick={() => setAberta(true)}>
        Cor: {atual.label}
      </button>
      <FolhaConfirmacao aberta={aberta} onFechar={() => setAberta(false)} titulo={`Cor do ${teamName(team)}`} texto="Escolha o colete. Se outro time já usa a cor, os dois trocam.">
        <div className="grid grid-cols-5 gap-3" role="group" aria-label="Cores dos coletes">
          {PALETA.map((c) => (
            <button
              key={c.key}
              type="button"
              disabled={pending}
              aria-label={c.label}
              aria-pressed={c.key === atual.key}
              className={cx("flex min-h-toque flex-col items-center gap-1 rounded-2xl border-2 py-2", c.key === atual.key ? "border-folha bg-folha" : "border-divisoria bg-branco")}
              onClick={() =>
                run(
                  () => setTeamColorAction(peladaId, team, c.key as CorKey),
                  () => setAberta(false),
                )
              }
            >
              <span className="inline-block size-8 rounded-full border-2 border-branco outline-1 outline-divisoria" style={{ backgroundColor: c.hex }} aria-hidden />
              <span className="tipo-apoio">{c.label}</span>
            </button>
          ))}
        </div>
        <FormMessage message={error} />
        <button type="button" className={cx(buttonClass("ghost"), "w-full")} onClick={() => setAberta(false)}>
          Cancelar
        </button>
      </FolhaConfirmacao>
    </>
  );
}
