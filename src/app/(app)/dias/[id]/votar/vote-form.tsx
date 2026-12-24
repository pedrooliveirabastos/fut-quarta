"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { Chip } from "@/components/chip";
import { FolhaConfirmacao } from "@/components/folha-confirmacao";
import { Icone } from "@/components/icone";
import { buttonClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { voteAction } from "../actions";

type Option = { id: string; name: string; userId: string | null; avatarV: number | null };

/** Voto único: depois de confirmado não dá para trocar, então a folha pede a confirmação. */
export function VoteForm({ peladaId, options, voted }: { peladaId: string; options: Option[]; voted?: { mvp: string; bagre: string } }) {
  const [mvp, setMvp] = useState<string | undefined>();
  const [bagre, setBagre] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { run, pending, error } = useAction();

  const nameOf = (id: string | undefined) => options.find((o) => o.id === id)?.name ?? "";

  if (sent || voted) {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="tipo-tela flex items-center gap-3">
          <span className="text-musgo">
            <Icone nome="vai" tamanho={32} />
          </span>
          {voted ? "Você já votou" : "Voto registrado!"}
        </p>
        <p className="tipo-texto">
          {voted ? `Seu voto: MVP ${nameOf(voted.mvp)} e bagre ${nameOf(voted.bagre)}. ` : ""}O voto não pode ser trocado. O resultado aparece quando a votação fechar.
        </p>
        <Link href={`/dias/${peladaId}`} className={cx(buttonClass("primary"), "w-full")}>
          Voltar para o dia
        </Link>
      </div>
    );
  }

  const section = (title: string, icon: "mvp" | "bagre", value: string | undefined, set: (id: string) => void) => (
    <section>
      <h2 className="tipo-tela mb-3 flex items-center gap-3">
        <span className="text-musgo">
          <Icone nome={icon} tamanho={32} />
        </span>
        {title}
      </h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label={title}>
        {options.map((o) => (
          <Chip key={o.id} selected={value === o.id} onClick={() => set(o.id)}>
            <Avatar userId={o.userId} version={o.avatarV} name={o.name} size="xs" />
            {o.name}
          </Chip>
        ))}
      </div>
    </section>
  );

  return (
    <div className="flex flex-col gap-8">
      {section("Quem foi o MVP?", "mvp", mvp, setMvp)}
      {section("Quem foi o bagre?", "bagre", bagre, setBagre)}
      <div className="flex flex-col gap-2">
        <FormMessage message={error} />
        <button
          type="button"
          disabled={pending || !mvp || !bagre}
          className={cx(buttonClass("primary"), "w-full")}
          onClick={() => setConfirming(true)}
        >
          {pending ? "Enviando…" : "Votar"}
        </button>
        <p className="tipo-apoio text-center text-texto-apoio">O voto é secreto e só vale uma vez: depois de confirmar, não dá para trocar.</p>
      </div>
      <FolhaConfirmacao
        aberta={confirming}
        onFechar={() => setConfirming(false)}
        titulo="Confirmar o voto?"
        texto={`MVP: ${nameOf(mvp)}. Bagre: ${nameOf(bagre)}. Depois de confirmar, não dá para trocar.`}
      >
        <button
          type="button"
          disabled={pending}
          className={cx(buttonClass("primary"), "w-full")}
          onClick={() =>
            run(
              () => voteAction(peladaId, mvp!, bagre!),
              () => {
                setConfirming(false);
                setSent(true);
              },
            )
          }
        >
          {pending ? "Enviando…" : "Confirmar voto"}
        </button>
        <button type="button" className={cx(buttonClass("ghost"), "w-full")} onClick={() => setConfirming(false)}>
          Voltar e revisar
        </button>
      </FolhaConfirmacao>
    </div>
  );
}
