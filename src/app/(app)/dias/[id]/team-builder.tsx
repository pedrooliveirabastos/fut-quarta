"use client";

import { useState } from "react";
import { Chip } from "@/components/chip";
import { Colete, teamName } from "@/components/colete";
import { Stepper } from "@/components/stepper";
import { buttonClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import type { Present } from "@/lib/jornada/data";
import type { GoalkeeperMode } from "@/lib/validation/schemas";
import { drawTeamsAction, setTeamAction, setTeamCountAction } from "./actions";
import { CopyTeams } from "./copy-teams";
import { TeamPreview } from "./team-preview";

const MODES = [
  { key: "sorteio", label: "Sorteio" },
  { key: "mao", label: "Na mão" },
] as const;
type Mode = (typeof MODES)[number]["key"];

const link = "tipo-texto min-h-toque self-start font-semibold text-musgo underline underline-offset-4 disabled:text-texto-apoio";

export function TeamBuilder({ peladaId, day, teamCount, presence, goalkeeperMode }: { peladaId: string; day: string; teamCount: number; presence: Present[]; goalkeeperMode: GoalkeeperMode }) {
  const line = presence.filter((p) => !p.isGoalkeeper);
  const [mode, setMode] = useState<Mode>("sorteio");
  // com tiers, todo mundo precisa ter um antes de sortear ou montar os times
  const missingTier = line.some((p) => p.tier !== null) ? line.filter((p) => p.tier === null) : [];
  const { run, pending, error } = useAction();
  // no modo "do time" o goleiro também recebe time
  const members = goalkeeperMode === "team" ? presence : line;
  const drawn = members.some((p) => p.team !== null);
  const teams = Array.from({ length: teamCount }, (_, i) => i + 1);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="tipo-texto font-semibold">Times</h2>
        <Stepper label="número de times" value={teamCount} min={2} max={6} disabled={pending} onChange={(n) => run(() => setTeamCountAction(peladaId, n))} />
      </div>

      <div role="tablist" aria-label="Como dividir" className="grid grid-cols-2 rounded-full bg-divisoria p-1">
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

      {missingTier.length > 0 ? (
        <p className="tipo-texto font-semibold">
          Coloque todos os jogadores em um tier antes de {mode === "mao" ? "montar os times" : "sortear"}: falta {missingTier.map((p) => p.name).join(", ")}.
        </p>
      ) : mode === "mao" ? (
        <ul className="divide-y divide-divisoria">
          {members.map((p) => (
            <li key={p.athleteId} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="tipo-texto font-semibold">
                {p.name}
                {p.isGoalkeeper && <span className="tipo-apoio ml-2 font-medium text-texto-apoio">goleiro</span>}
              </span>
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
          onClick={() => run(() => drawTeamsAction(peladaId))}
        >
          {pending ? "Aguarde…" : drawn ? "Sortear de novo" : "Sortear times"}
        </button>
      )}
      <FormMessage message={error} />
      {drawn && <TeamPreview presence={presence} teamCount={teamCount} goalkeeperMode={goalkeeperMode} />}
      {drawn && line.every((p) => p.team !== null) && <CopyTeams day={day} presence={presence} teamCount={teamCount} goalkeeperMode={goalkeeperMode} />}
    </div>
  );
}
