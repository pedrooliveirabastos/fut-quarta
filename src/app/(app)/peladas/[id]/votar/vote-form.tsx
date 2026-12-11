"use client";

import Link from "next/link";
import { useState } from "react";
import { Chip } from "@/components/chip";
import { Icone } from "@/components/icone";
import { buttonClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { voteAction } from "../actions";

type Option = { id: string; name: string };

export function VoteForm({ peladaId, options, initial }: { peladaId: string; options: Option[]; initial: { mvp?: string; bagre?: string } }) {
  const [mvp, setMvp] = useState(initial.mvp);
  const [bagre, setBagre] = useState(initial.bagre);
  const [sent, setSent] = useState(false);
  const { run, pending, error } = useAction();

  if (sent) {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="tipo-tela flex items-center gap-3">
          <span className="text-musgo">
            <Icone nome="vai" tamanho={32} />
          </span>
          Voto registrado!
        </p>
        <p className="tipo-texto">O resultado aparece quando a votação fechar.</p>
        <Link href={`/peladas/${peladaId}`} className={cx(buttonClass("primary"), "w-full")}>
          Voltar para a pelada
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
          onClick={() => run(() => voteAction(peladaId, mvp!, bagre!), () => setSent(true))}
        >
          {pending ? "Enviando…" : "Votar"}
        </button>
        <p className="tipo-apoio text-center text-texto-apoio">O voto é secreto. Dá para trocar enquanto a votação estiver aberta.</p>
      </div>
    </div>
  );
}
