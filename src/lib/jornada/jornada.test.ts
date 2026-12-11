import { describe, expect, it } from "vitest";
import { elapsedAt, formatClock } from "./clock";
import { drawByTiers, drawRandom, type RankedPlayer } from "./draw";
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
    { id: "rafa", tier: 1, order: 1 },
    { id: "binho", tier: 1, order: 2 },
    { id: "gui", tier: 1, order: 3 },
    { id: "pedro", tier: 2, order: 1 },
    { id: "juninho", tier: 2, order: 2 },
    { id: "vitor", tier: 2, order: 3 },
  ];
  it("distribui em zigue-zague pela ordem de habilidade", () => {
    expect(byTeam(drawByTiers(players, 3))).toEqual([["rafa", "vitor"], ["binho", "juninho"], ["gui", "pedro"]]);
  });
  it("ao sortear de novo, cada time continua com um de cada tier", () => {
    for (let i = 0; i < 50; i++) {
      for (const team of byTeam(drawByTiers(players, 3, true))) {
        expect(team.filter((id) => ["rafa", "binho", "gui"].includes(id))).toHaveLength(1);
        expect(team).toHaveLength(2);
      }
    }
  });
  it("times diferem em no máximo um jogador", () => {
    const sizes = byTeam(drawRandom(Array.from({ length: 14 }, (_, i) => `p${i}`), 3)).map((t) => t.length);
    expect(sizes.sort()).toEqual([4, 5, 5]);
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
