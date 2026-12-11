"use client";

import { useState } from "react";
import { Chip } from "@/components/chip";
import { Colete, teamName } from "@/components/colete";
import { Stepper } from "@/components/stepper";
import { buttonClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import type { Present } from "@/lib/jornada/data";
import { drawTeamsAction, saveTiersAction, setTeamAction, setTeamCountAction } from "./actions";
import { TeamPreview } from "./team-preview";

const MODES = [
  { key: "sorteio", label: "Sorteio" },
  { key: "tiers", label: "Tiers" },
  { key: "mao", label: "Na mão" },
] as const;
type Mode = (typeof MODES)[number]["key"];

const link = "tipo-texto min-h-toque self-start font-semibold text-musgo underline underline-offset-4 disabled:text-texto-apoio";

export function TeamBuilder({ peladaId, teamCount, presence }: { peladaId: string; teamCount: number; presence: Present[] }) {
  const line = presence.filter((p) => !p.isGoalkeeper);
  const [mode, setMode] = useState<Mode>(line.some((p) => p.tier !== null) ? "tiers" : "sorteio");
  const { run, pending, error } = useAction();
  const drawn = line.some((p) => p.team !== null);
  const teams = Array.from({ length: teamCount }, (_, i) => i + 1);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="tipo-texto font-semibold">Times</h2>
        <Stepper label="número de times" value={teamCount} min={2} max={6} disabled={pending} onChange={(n) => run(() => setTeamCountAction(peladaId, n))} />
      </div>

      <div role="tablist" aria-label="Como dividir" className="grid grid-cols-3 rounded-full bg-divisoria p-1">
        {MODES.map((m) => (
          <button
            key={m.key}
            type="button"
            role="tab"
            aria-selected={mode === m.key}
            onClick={() => setMode(m.key)}
            className={cx("tipo-apoio min-h-toque rounded-full font-semibold", mode === m.key && "bg-musgo text-branco")}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === "tiers" && <TierEditor peladaId={peladaId} players={line} />}

      {mode === "mao" ? (
        <ul className="divide-y divide-divisoria">
          {line.map((p) => (
            <li key={p.athleteId} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="tipo-texto font-semibold">{p.name}</span>
              <span className="flex gap-1" role="group" aria-label={`Time de ${p.name}`}>
                {teams.map((t) => (
                  <Chip
                    key={t}
                    selected={p.team === t}
                    disabled={pending}
                    aria-label={`${p.name} no ${teamName(t)}`}
                    className="px-3"
                    onClick={() => run(() => setTeamAction(peladaId, p.athleteId, p.team === t ? null : t))}
                  >
                    <Colete team={t} />
                    {t}
                  </Chip>
                ))}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <button
          type="button"
          className={cx(drawn ? link : cx(buttonClass("ghost"), "w-full"))}
          disabled={pending}
          onClick={() => run(() => drawTeamsAction(peladaId, mode === "tiers", drawn))}
        >
          {pending ? "Aguarde…" : drawn ? "Sortear de novo" : "Sortear times"}
        </button>
      )}
      <FormMessage message={error} />
      {drawn && <TeamPreview presence={presence} teamCount={teamCount} />}
    </div>
  );
}

/** Toque nos jogadores do melhor para o pior; cada tier guarda a ordem dos toques. */
function TierEditor({ peladaId, players }: { peladaId: string; players: Present[] }) {
  const [tiers, setTiers] = useState<string[][]>(() => {
    const max = Math.max(1, ...players.map((p) => p.tier ?? 0));
    return Array.from({ length: max }, (_, i) =>
      players
        .filter((p) => p.tier === i + 1)
        .sort((a, b) => (a.tierOrder ?? 0) - (b.tierOrder ?? 0))
        .map((p) => p.athleteId),
    );
  });
  const [active, setActive] = useState(0);
  const { run, error } = useAction();
  const names = new Map(players.map((p) => [p.athleteId, p.name]));
  const placed = new Set(tiers.flat());
  const free = players.filter((p) => !placed.has(p.athleteId));

  function change(next: string[][]) {
    setTiers(next);
    run(() => saveTiersAction(peladaId, next.map((t) => t.filter((x) => names.has(x)))));
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="tipo-apoio text-texto-apoio">Escolha o tier e toque nos jogadores do melhor para o pior.</p>
      {tiers.map((ids, t) => (
        <div key={t} className={cx("rounded-2xl border-2 p-3", active === t ? "border-musgo" : "border-divisoria")}>
          <button type="button" aria-pressed={active === t} className="tipo-texto min-h-toque w-full text-left font-semibold" onClick={() => setActive(t)}>
            Tier {t + 1}
          </button>
          <div className="flex flex-wrap gap-2">
            {ids
              .filter((x) => names.has(x))
              .map((x, i) => (
                <Chip key={x} aria-label={`Tirar ${names.get(x)} do Tier ${t + 1}`} onClick={() => change(tiers.map((list) => list.filter((y) => y !== x)))}>
                  {i + 1}. {names.get(x)}
                </Chip>
              ))}
            {ids.length === 0 && <span className="tipo-apoio text-texto-apoio">Vazio</span>}
          </div>
        </div>
      ))}
      <button
        type="button"
        className={link}
        onClick={() => {
          setTiers([...tiers, []]);
          setActive(tiers.length);
        }}
      >
        Adicionar tier
      </button>
      {free.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Jogadores sem tier">
          {free.map((p) => (
            <Chip key={p.athleteId} onClick={() => change(tiers.map((list, t) => (t === active ? [...list, p.athleteId] : list)))}>
              {p.name}
            </Chip>
          ))}
        </div>
      )}
      <FormMessage message={error} />
    </div>
  );
}
