export type RankedPlayer = { id: string; tier: number | null };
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

/** Sorteio simples: embaralha e distribui, deixando os times com o mesmo número de jogadores. */
export function drawRandom(ids: string[], teamCount: number, random: Random = Math.random, load: number[] = []): Draw {
  return drawByTiers(ids.map((id) => ({ id, tier: null })), teamCount, random, load);
}

/** Goleiros no modo "do time": no máximo um por time; os que passam do número de times ficam de fora. */
export function drawGoalkeepers(ids: string[], teamCount: number, random: Random = Math.random): Draw {
  const teams = shuffle(Array.from({ length: teamCount }, (_, i) => i + 1), random);
  return shuffle(ids, random)
    .slice(0, teamCount)
    .map((id, i) => ({ id, team: teams[i] }));
}

/**
 * Sorteio por tiers: cada tier é espalhado entre os times, um jogador de cada tier
 * por time. Quando o tier não divide certo, os que sobram vão para os times com
 * menos jogadores, então os times diferem em no máximo um jogador.
 * Quem ficou sem tier conta como um tier à parte, no fim.
 * `load`: jogadores que cada time já tem (ex.: goleiros), contados para equilibrar.
 */
export function drawByTiers(players: RankedPlayer[], teamCount: number, random: Random = Math.random, load: number[] = []): Draw {
  const tiers = new Map<number, string[]>();
  for (const p of players) {
    const key = p.tier ?? Number.POSITIVE_INFINITY;
    tiers.set(key, [...(tiers.get(key) ?? []), p.id]);
  }

  const total = Array.from({ length: teamCount }, (_, t) => load[t] ?? 0);
  const draw: Draw = [];

  for (const key of [...tiers.keys()].sort((a, b) => a - b)) {
    const inTier = Array<number>(teamCount).fill(0);
    for (const id of shuffle(tiers.get(key)!, random)) {
      // menos jogadores deste tier, depois menos jogadores no total; empate no sorteio
      const best = Math.min(...inTier.map((n, t) => n * 1000 + total[t]));
      const options = inTier.flatMap((n, t) => (n * 1000 + total[t] === best ? [t] : []));
      const team = options[Math.floor(random() * options.length)];
      inTier[team]++;
      total[team]++;
      draw.push({ id, team: team + 1 });
    }
  }
  return draw;
}
