"use client";

import { useOptimistic, useState } from "react";
import { Chip } from "@/components/chip";
import { Colete, teamName } from "@/components/colete";
import { Stepper } from "@/components/stepper";
import { buttonClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import type { Present } from "@/lib/jornada/data";
import { ordenarPorTier } from "@/lib/jornada/tiers";
import type { GoalkeeperMode } from "@/lib/validation/schemas";
import { SeletorDeCor } from "./seletor-de-cor";
import { drawTeamsAction, setTeamAction, setTeamCountAction, swapTeamsAction } from "./actions";
import { CopyTeams } from "./copy-teams";
import { TeamPreview } from "./team-preview";

const MODES = [
  { key: "sorteio", label: "Sorteio" },
  { key: "mao", label: "Na mão" },
] as const;
type Mode = (typeof MODES)[number]["key"];

const link = "tipo-texto min-h-toque self-start font-semibold text-musgo underline underline-offset-4 disabled:text-texto-apoio";

/** Quantos de cada tier o time tem: "T1×2 T2×1". Vazio quando o dia não usa tiers. */
function tierSummary(players: Present[]) {
  const counts = new Map<number, number>();
  for (const p of players) if (p.tier !== null) counts.set(p.tier, (counts.get(p.tier) ?? 0) + 1);
  return [...counts].sort(([a], [b]) => a - b).map(([tier, n]) => `T${tier}×${n}`).join(" ");
}

export function TeamBuilder({ peladaId, day, teamCount, presence: saved, goalkeeperMode }: { peladaId: string; day: string; teamCount: number; presence: Present[]; goalkeeperMode: GoalkeeperMode }) {
  // o toque aparece na hora; se o servidor recusar, volta sozinho ao que estava salvo
  const [presence, showMove] = useOptimistic(saved, (state, move: { id: string; team: number | null } | { swap: [string, string] }) => {
    if ("swap" in move) {
      const [a, b] = move.swap.map((id) => state.find((p) => p.athleteId === id));
      return state.map((p) => (p === a ? { ...p, team: b?.team ?? null } : p === b ? { ...p, team: a?.team ?? null } : p));
    }
    return state.map((p) => (p.athleteId === move.id ? { ...p, team: move.team } : p));
  });
  const [selected, setSelected] = useState<string | null>(null);
  const line = presence.filter((p) => !p.isGoalkeeper);
  const [mode, setMode] = useState<Mode>("sorteio");
  // com tiers, todo mundo precisa ter um antes de sortear ou montar os times
  const missingTier = line.some((p) => p.tier !== null) ? line.filter((p) => p.tier === null) : [];
  const { run, pending, error } = useAction();
  // no modo "do time" o goleiro também recebe time
  const members = goalkeeperMode === "team" ? presence : line;
  const drawn = members.some((p) => p.team !== null);
  const teams = Array.from({ length: teamCount }, (_, i) => i + 1);
  const without = members.filter((p) => p.team === null);
  const chosen = members.find((p) => p.athleteId === selected);

  function place(team: number | null) {
    if (!chosen) return;
    const id = chosen.athleteId;
    setSelected(null);
    run(() => {
      showMove({ id, team });
      return setTeamAction(peladaId, id, team);
    });
  }

  // com um jogador escolhido, tocar no nome de outro que está em outro lugar troca os dois;
  // no mesmo lugar (ou sem nada escolhido), só muda a escolha
  function pickPlayer(p: Present) {
    if (selected === p.athleteId) return setSelected(null);
    if (chosen && chosen.team !== p.team) {
      const a = chosen.athleteId;
      setSelected(null);
      return run(() => {
        showMove({ swap: [a, p.athleteId] });
        return swapTeamsAction(peladaId, a, p.athleteId);
      });
    }
    setSelected(p.athleteId);
  }

  const pick = (p: Present) => (
    <Chip key={p.athleteId} selected={selected === p.athleteId} onClick={() => pickPlayer(p)}>
      {p.name}
      {p.isGoalkeeper && <span className="text-texto-apoio">goleiro</span>}
      {p.tier !== null && <span className="text-texto-apoio">T{p.tier}</span>}
    </Chip>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="tipo-texto font-semibold">Times</h2>
        <Stepper label="número de times" value={teamCount} min={2} max={6} disabled={pending} onChange={(n) => run(() => setTeamCountAction(peladaId, n))} />
      </div>

      <section aria-label="Cores dos times" className="flex flex-col gap-1">
        {teams.map((t) => (
          <div key={t} className="flex items-center justify-between gap-3">
            <span className="tipo-apoio flex items-center gap-2 font-semibold">
              <Colete team={t} />
              {teamName(t)}
            </span>
            <SeletorDeCor peladaId={peladaId} team={t} />
          </div>
        ))}
      </section>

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
        <div className="flex flex-col gap-4">
          <p className="tipo-apoio text-texto-apoio" aria-live="polite">
            {chosen ? `Toque no time para colocar ${chosen.name}, ou no nome de outro jogador para trocar os dois de lugar.` : "Toque em um jogador. Depois toque no time, ou em outro jogador para trocar os dois de lugar."}
          </p>
          <section aria-label="Sem time" className="rounded-2xl border-2 border-divisoria p-3">
            <h3 className="tipo-texto font-semibold">Sem time ({without.length})</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {without.map((p) => pick(p))}
              {without.length === 0 && <span className="tipo-apoio text-texto-apoio">Todo mundo tem time.</span>}
            </div>
            {chosen?.team != null && (
              <button type="button" className={cx(link, "mt-2")} onClick={() => place(null)}>
                Tirar {chosen.name} do time
              </button>
            )}
          </section>
          {teams.map((t) => {
            const inTeam = ordenarPorTier(members.filter((p) => p.team === t));
            return (
              <section key={t} aria-label={teamName(t)} className={cx("rounded-2xl border-2 p-3", chosen && chosen.team !== t ? "border-musgo" : "border-divisoria")}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="tipo-texto flex items-center gap-2 font-semibold">
                    <Colete team={t} />
                    {teamName(t)}
                    <span className="tipo-apoio font-medium text-texto-apoio">
                      {inTeam.length} {inTeam.length === 1 ? "jogador" : "jogadores"}
                      {tierSummary(inTeam) && `, ${tierSummary(inTeam)}`}
                    </span>
                  </h3>
                  {chosen && chosen.team !== t && (
                    <button type="button" className={buttonClass("compact")} aria-label={`Colocar ${chosen.name} no ${teamName(t)}`} onClick={() => place(t)}>
                      Colocar aqui
                    </button>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {inTeam.map((p) => pick(p))}
                  {inTeam.length === 0 && <span className="tipo-apoio text-texto-apoio">Vazio</span>}
                </div>
              </section>
            );
          })}
        </div>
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
      {drawn && mode === "sorteio" && <TeamPreview presence={presence} teamCount={teamCount} goalkeeperMode={goalkeeperMode} />}
      {drawn && line.every((p) => p.team !== null) && <CopyTeams day={day} presence={presence} teamCount={teamCount} goalkeeperMode={goalkeeperMode} />}
    </div>
  );
}
