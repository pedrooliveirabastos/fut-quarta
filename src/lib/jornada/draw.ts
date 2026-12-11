export type RankedPlayer = { id: string; tier: number | null; order: number | null };
export type Draw = { id: string; team: number }[];
type Random = () => number;

function shuffle<T>(items: T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Sorteio simples: embaralha e distribui um para cada time. */
export function drawRandom(ids: string[], teamCount: number, random: Random = Math.random): Draw {
  return shuffle(ids, random).map((id, i) => ({ id, team: (i % teamCount) + 1 }));
}

/**
 * Sorteio por tiers: ordena do melhor para o pior e distribui em zigue-zague
 * (1º, 2º, 3º, 3º, 2º, 1º...). Com `reshuffle`, troca vizinhos do mesmo tier
 * (habilidade parecida) e embaralha qual time recebe qual grupo.
 * Quem ficou sem tier entra no fim, em ordem aleatória.
 */
export function drawByTiers(
  players: RankedPlayer[],
  teamCount: number,
  reshuffle = false,
  random: Random = Math.random,
): Draw {
  const ranked = players
    .filter((p) => p.tier !== null)
    .sort((a, b) => a.tier! - b.tier! || (a.order ?? 0) - (b.order ?? 0));
  const rest = shuffle(players.filter((p) => p.tier === null), random);

  if (reshuffle) {
    for (let i = 0; i + 1 < ranked.length; i++) {
      if (ranked[i].tier === ranked[i + 1].tier && random() < 0.5) {
        [ranked[i], ranked[i + 1]] = [ranked[i + 1], ranked[i]];
        i++; // cada jogador troca no máximo uma vez
      }
    }
  }

  const labels = Array.from({ length: teamCount }, (_, i) => i + 1);
  const teams = reshuffle ? shuffle(labels, random) : labels;

  return [...ranked, ...rest].map((p, i) => {
    const column = i % teamCount;
    const forward = Math.floor(i / teamCount) % 2 === 0;
    return { id: p.id, team: teams[forward ? column : teamCount - 1 - column] };
  });
}
