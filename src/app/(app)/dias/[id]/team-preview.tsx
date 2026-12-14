import { Colete, teamName } from "@/components/colete";
import type { Present } from "@/lib/jornada/data";

/** Times lado a lado, com a cor do colete. */
export function TeamPreview({ presence, teamCount }: { presence: Present[]; teamCount: number }) {
  const teams = Array.from({ length: teamCount }, (_, i) => i + 1);
  const without = presence.filter((p) => !p.isGoalkeeper && p.team === null);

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
              {presence
                .filter((p) => p.team === t)
                .map((p) => (
                  <li key={p.athleteId} className="break-words">
                    {p.name}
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
