"use client";

import { useState } from "react";
import { Stepper } from "@/components/stepper";
import { buttonClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";

type Rules = { durationMin: number; goalLimit: number; firstGoalLimit: number; tieRule: "choose" | "both_out" };

const FIELDS = [
  { key: "durationMin", label: "Duração", hint: "Tempo de cada partida", max: 60, suffix: "'" },
  { key: "goalLimit", label: "Gols para encerrar", hint: "Vale para as partidas", max: 20, suffix: "" },
  { key: "firstGoalLimit", label: "Primeira partida", hint: "Gols para encerrar", max: 20, suffix: "" },
] as const;

export function RulesForm({
  initial,
  save,
  note,
}: {
  initial: Rules;
  save: (rules: Rules) => Promise<{ ok: boolean; message?: string }>;
  note: string;
}) {
  const [rules, setRules] = useState(initial);
  const [saved, setSaved] = useState(false);
  const { run, pending, error } = useAction();
  const change = (patch: Partial<Rules>) => {
    setRules((r) => ({ ...r, ...patch }));
    setSaved(false);
  };

  return (
    <div className="flex flex-1 flex-col gap-6">
      <ul className="divide-y divide-divisoria border-b border-divisoria">
        {FIELDS.map((f) => (
          <li key={f.key} className="flex items-center justify-between gap-3 pb-4 not-first:pt-4">
            <div>
              <p className="tipo-texto font-semibold">{f.label}</p>
              <p className="tipo-apoio text-texto-apoio">{f.hint}</p>
            </div>
            <Stepper label={f.label} value={rules[f.key]} min={1} max={f.max} suffix={f.suffix} onChange={(v) => change({ [f.key]: v })} />
          </li>
        ))}
      </ul>
      <fieldset>
        <legend className="tipo-texto mb-2 font-semibold">No empate</legend>
        {(
          [
            ["choose", "Escolher quem fica"],
            ["both_out", "Os dois times saem"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="tipo-texto flex min-h-toque items-center gap-3">
            <input
              type="radio"
              name="tieRule"
              className="size-6 accent-musgo"
              checked={rules.tieRule === value}
              onChange={() => change({ tieRule: value })}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <p className="tipo-apoio text-texto-apoio">{note}</p>
      <div className="mt-auto flex flex-col gap-2">
        <FormMessage ok={saved && !error} message={error ?? (saved ? "Regras salvas!" : undefined)} />
        <button
          type="button"
          disabled={pending}
          className={cx(buttonClass("primary"), "w-full")}
          onClick={() => run(() => save(rules), () => setSaved(true))}
        >
          {pending ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </div>
  );
}
