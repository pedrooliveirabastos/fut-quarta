import { Colete, teamName } from "@/components/colete";
import type { Present } from "@/lib/jornada/data";
import { ordenarPorTier } from "@/lib/jornada/tiers";
import type { GoalkeeperMode } from "@/lib/validation/schemas";

/** Times lado a lado, com a cor do colete. No modo fixo, goleiro não pertence a time. */
export function TeamPreview({ presence, teamCount, goalkeeperMode = "fixed" }: { presence: Present[]; teamCount: number; goalkeeperMode?: GoalkeeperMode }) {
  const teams = Array.from({ length: teamCount }, (_, i) => i + 1);
  const members = presence.filter((p) => goalkeeperMode === "team" || !p.isGoalkeeper);
  const without = members.filter((p) => p.team === null);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-x-3 gap-y-5">
        {teams.map((t) => (
          <div key={t} className="min-w-0">
            <h3 className="tipo-texto flex items-center gap-2 font-semibold">
              <Colete team={t} />
              {teamName(t)}
            </h3>
            <ul className="tipo-texto mt-1">
              {ordenarPorTier(members.filter((p) => p.team === t)).map((p) => (
                <li key={p.athleteId} className="break-words">
                  {p.name}
                  {p.tier !== null && <span className="tipo-apoio text-texto-apoio"> T{p.tier}</span>}
                  {p.isGoalkeeper && <span className="tipo-apoio text-texto-apoio"> (goleiro)</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {without.length > 0 && (
        <p className="tipo-apoio text-texto-apoio">Sem time: {without.map((p) => p.name).join(", ")}</p>
      )}
    </div>
  );
}
