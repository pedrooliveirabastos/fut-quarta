import { describe, expect, it } from "vitest";
import { elapsedAt, formatClock } from "./clock";
import { drawByTiers, drawGoalkeepers, drawRandom, type RankedPlayer } from "./draw";
import { goalkeeperSlots } from "./goalkeepers";
import { periodRange, winRate } from "./periods";
import { nextMatchup } from "./rotation";

const game = (teamA: number, teamB: number, stays: number | null) => ({ teamA, teamB, stays });

describe("rodízio", () => {
  it("começa com os times 1 e 2", () => expect(nextMatchup(3, [])).toEqual([1, 2]));
  it("quem ganha fica e o que estava fora entra", () => {
    expect(nextMatchup(3, [game(1, 2, 1)])).toEqual([1, 3]);
    expect(nextMatchup(3, [game(1, 2, 1), game(1, 3, 3)])).toEqual([3, 2]);
  });
  it("com 4 times, quem perde vai para o fim da fila", () => {
    expect(nextMatchup(4, [game(1, 2, 1)])).toEqual([1, 3]);
    expect(nextMatchup(4, [game(1, 2, 1), game(1, 3, 1)])).toEqual([1, 4]);
    expect(nextMatchup(4, [game(1, 2, 1), game(1, 3, 1), game(1, 4, 1)])).toEqual([1, 2]);
  });
  it("os dois saem: entram os dois da fila", () => expect(nextMatchup(4, [game(1, 2, 0)])).toEqual([3, 4]));
  it("com 2 times, continuam os mesmos", () => expect(nextMatchup(2, [game(1, 2, 2)])).toEqual([2, 1]));
  it("ignora time que deixou de existir", () => expect(nextMatchup(2, [game(1, 3, 3)])).toEqual([2, 1]));
});

const byTeam = (draw: { id: string; team: number }[]) =>
  [1, 2, 3].map((t) => draw.filter((d) => d.team === t).map((d) => d.id).sort());

describe("sorteio", () => {
  const players: RankedPlayer[] = [
    { id: "rafa", tier: 1 },
    { id: "binho", tier: 1 },
    { id: "gui", tier: 1 },
    { id: "pedro", tier: 2 },
    { id: "juninho", tier: 2 },
    { id: "vitor", tier: 2 },
  ];
  it("cada time fica com um jogador de cada tier", () => {
    for (let i = 0; i < 50; i++) {
      for (const team of byTeam(drawByTiers(players, 3))) {
        expect(team.filter((id) => ["rafa", "binho", "gui"].includes(id))).toHaveLength(1);
        expect(team).toHaveLength(2);
      }
    }
  });
  it("sobra de tier vai para os times menores", () => {
    const uneven: RankedPlayer[] = [
      ...["a1", "a2", "a3", "a4"].map((id) => ({ id, tier: 1 })),
      ...["b1", "b2", "b3"].map((id) => ({ id, tier: 2 })),
    ];
    for (let i = 0; i < 50; i++) {
      const teams = byTeam(drawByTiers(uneven, 3));
      expect(teams.map((t) => t.length).sort()).toEqual([2, 2, 3]);
      for (const team of teams) expect(team.filter((id) => id.startsWith("b"))).toHaveLength(1);
    }
  });
  it("times diferem em no máximo um jogador", () => {
    const sizes = byTeam(drawRandom(Array.from({ length: 14 }, (_, i) => `p${i}`), 3)).map((t) => t.length);
    expect(sizes.sort()).toEqual([4, 5, 5]);
  });
});

describe("goleiros", () => {
  const k = (athleteId: string, gkSlot: number | null = null) => ({ athleteId, gkSlot });
  it("gol vazio recebe o primeiro goleiro sem gol, por ordem de chegada", () => {
    const { gol1, gol2, reserve } = goalkeeperSlots([k("a"), k("b"), k("c")]);
    expect([gol1?.athleteId, gol2?.athleteId, reserve.map((r) => r.athleteId)]).toEqual(["a", "b", ["c"]]);
  });
  it("respeita o gol já escolhido", () => {
    const { gol1, gol2, reserve } = goalkeeperSlots([k("a"), k("b", 1), k("c", 2)]);
    expect([gol1?.athleteId, gol2?.athleteId, reserve.map((r) => r.athleteId)]).toEqual(["b", "c", ["a"]]);
  });
  it("com um goleiro só, o outro gol fica vazio", () => {
    const { gol1, gol2 } = goalkeeperSlots([k("a")]);
    expect([gol1?.athleteId, gol2]).toEqual(["a", null]);
  });
  it("no modo do time, cada time recebe no máximo um goleiro", () => {
    for (let i = 0; i < 30; i++) {
      const draw = drawGoalkeepers(["g1", "g2", "g3", "g4"], 3);
      expect(draw).toHaveLength(3);
      expect(new Set(draw.map((d) => d.team)).size).toBe(3);
    }
  });
  it("o goleiro conta no tamanho do time ao sortear a linha", () => {
    for (let i = 0; i < 30; i++) {
      // time 1 já tem goleiro: com 7 de linha, ele fica com 2 de linha e os outros com 2 ou 3
      const draw = drawRandom(Array.from({ length: 7 }, (_, n) => `p${n}`), 3, Math.random, [1, 0, 0]);
      const sizes = [1, 2, 3].map((t) => draw.filter((d) => d.team === t).length);
      expect(sizes[0]).toBe(2);
      expect(sizes.reduce((a, b) => a + b)).toBe(7);
    }
  });
});

describe("períodos", () => {
  it("semana vai de segunda a domingo", () => {
    expect(periodRange("semana", "2026-12-16")).toMatchObject({ from: "2026-12-14", to: "2026-12-20" });
  });
  it("mês e semestre", () => {
    expect(periodRange("mes", "2026-02-10")).toMatchObject({ from: "2026-02-01", to: "2026-02-28" });
    expect(periodRange("semestre", "2026-12-16")).toMatchObject({ from: "2026-07-01", to: "2026-12-31" });
  });
  it("aproveitamento", () => {
    expect(winRate(11, 18)).toBe(61);
    expect(winRate(0, 0)).toBe(0);
  });
});

describe("cronômetro", () => {
  const start = "2026-12-09T22:00:00.000Z";
  const t0 = new Date(start).getTime();

  it("parado: só o acumulado", () => expect(elapsedAt({ elapsedMs: 90_000, runningSince: null }, t0 + 60_000)).toBe(90_000));
  it("rolando: acumulado mais o trecho atual", () =>
    expect(elapsedAt({ elapsedMs: 90_000, runningSince: start }, t0 + 30_500)).toBe(120_500));
  it("relógio atrasado não deixa o tempo voltar", () => expect(elapsedAt({ elapsedMs: 5_000, runningSince: start }, t0 - 2_000)).toBe(5_000));
  it("formata mm:ss", () => expect(formatClock(452_999)).toBe("07:32"));
});
