"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Stepper } from "@/components/stepper";
import { buttonClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import type { GoalkeeperMode, TieRule } from "@/lib/validation/schemas";

type Rules = { durationMin: number; firstDurationMin: number | null; goalLimit: number; firstGoalLimit: number; tieRule: TieRule; goalkeeperMode: GoalkeeperMode };

const FIELDS = [
  { key: "durationMin", label: "Duração", hint: "Tempo de cada partida", max: 60, suffix: "'" },
  { key: "firstDurationMin", label: "Duração da primeira partida", hint: "Tempo da primeira partida do dia", max: 60, suffix: "'" },
  { key: "goalLimit", label: "Gols para encerrar", hint: "Vale para as partidas", max: 20, suffix: "" },
  { key: "firstGoalLimit", label: "Primeira partida", hint: "Gols para encerrar", max: 20, suffix: "" },
] as const;

const TIE_RULES = [
  ["choose", "Escolher quem fica"],
  ["longest", "Sai quem está há mais tempo"],
  ["both_out", "Os dois times saem"],
] as const;

const GOALKEEPER_MODES = [
  ["fixed", "Fixos nos lados", "Cada goleiro fica num gol e os times rodam na frente dele"],
  ["team", "Acompanham o time", "O goleiro joga no time dele e sai e entra com ele"],
] as const;

export function RulesForm({
  initial,
  save,
  note,
  afterSave,
}: {
  initial: Rules;
  save: (rules: Rules) => Promise<{ ok: boolean; message?: string }>;
  note: string;
  /** Para onde ir depois de salvar com sucesso. Sem isso, fica na tela com "Regras salvas!". */
  afterSave?: string;
}) {
  const router = useRouter();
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
            <Stepper
              label={f.label}
              // sem duração própria, a primeira partida acompanha a duração das demais
              value={f.key === "firstDurationMin" ? (rules.firstDurationMin ?? rules.durationMin) : rules[f.key]}
              min={1}
              max={f.max}
              suffix={f.suffix}
              onChange={(v) => change({ [f.key]: v })}
            />
          </li>
        ))}
      </ul>
      <fieldset>
        <legend className="tipo-texto mb-2 font-semibold">No empate</legend>
        {TIE_RULES.map(([value, label]) => (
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
      <fieldset>
        <legend className="tipo-texto mb-2 font-semibold">Goleiros</legend>
        {GOALKEEPER_MODES.map(([value, label, hint]) => (
          <label key={value} className="tipo-texto flex min-h-toque items-center gap-3 py-1">
            <input
              type="radio"
              name="goalkeeperMode"
              className="size-6 shrink-0 accent-musgo"
              checked={rules.goalkeeperMode === value}
              onChange={() => change({ goalkeeperMode: value })}
            />
            <span>
              {label}
              <span className="tipo-apoio block text-texto-apoio">{hint}</span>
            </span>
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
          onClick={() =>
            run(
              () => save(rules),
              () => {
                setSaved(true);
                // só chega aqui se salvou; em caso de erro fica na tela com a mensagem
                if (afterSave) router.push(afterSave);
              },
            )
          }
        >
          {pending ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </div>
  );
}
