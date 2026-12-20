"use client";

import { useState } from "react";
import { teamName } from "@/components/colete";
import { formatDayMonth } from "@/lib/datetime";
import type { Present } from "@/lib/jornada/data";
import type { GoalkeeperMode } from "@/lib/validation/schemas";

const link = "tipo-texto min-h-toque self-start font-semibold text-musgo underline underline-offset-4";

/** Texto para o grupo: só os times e os nomes, sem nenhuma pista de tier. */
export function teamsMessage(day: string, presence: Present[], teamCount: number, goalkeeperMode: GoalkeeperMode) {
  const lines = Array.from({ length: teamCount }, (_, i) => i + 1).map((t) => {
    const names = presence
      .filter((p) => p.team === t && (goalkeeperMode === "team" || !p.isGoalkeeper))
      .map((p) => p.name)
      .sort((a, b) => a.localeCompare(b));
    return `${teamName(t)}: ${names.join(", ")}`;
  });
  // uma linha em branco entre os times, para cada um ficar separado ao colar no grupo
  return [`Fut de ${formatDayMonth(day)}`, lines.join("\n\n")].join("\n");
}

export function CopyTeams({ day, presence, teamCount, goalkeeperMode }: { day: string; presence: Present[]; teamCount: number; goalkeeperMode: GoalkeeperMode }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(teamsMessage(day, presence, teamCount, goalkeeperMode));
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="flex flex-col">
      <button type="button" className={link} onClick={copy}>
        Copiar times para o grupo
      </button>
      <p role="status" className="tipo-apoio text-texto-apoio">
        {state === "copied" && "Copiado! É só colar no grupo."}
        {state === "failed" && "Não deu para copiar. Tente de novo."}
      </p>
    </div>
  );
}
