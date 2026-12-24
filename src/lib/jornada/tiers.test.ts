import { describe, expect, it } from "vitest";
import { ordenarPorTier } from "./tiers";

const j = (name: string, tier: number | null, tierOrder: number | null = null) => ({ name, tier, tierOrder });

describe("ordenarPorTier", () => {
  it("T1 antes de T2 antes de T3", () => {
    expect(ordenarPorTier([j("c", 3), j("a", 1), j("b", 2)]).map((p) => p.name)).toEqual(["a", "b", "c"]);
  });
  it("no mesmo tier vale a ordem de habilidade do admin", () => {
    expect(ordenarPorTier([j("z", 1, 2), j("a", 1, 1)]).map((p) => p.name)).toEqual(["a", "z"]);
  });
  it("sem ordem definida, desempata pelo nome", () => {
    expect(ordenarPorTier([j("Marcos", 1), j("Bia", 1)]).map((p) => p.name)).toEqual(["Bia", "Marcos"]);
  });
  it("sem tier vai para o fim (sorteio sem tiers fica por nome)", () => {
    expect(ordenarPorTier([j("goleiro", null), j("b", 2), j("a", 1)]).map((p) => p.name)).toEqual(["a", "b", "goleiro"]);
    expect(ordenarPorTier([j("Rafa", null), j("Ana", null)]).map((p) => p.name)).toEqual(["Ana", "Rafa"]);
  });
  it("não altera a lista original", () => {
    const lista = [j("b", 2), j("a", 1)];
    ordenarPorTier(lista);
    expect(lista.map((p) => p.name)).toEqual(["b", "a"]);
  });
});
