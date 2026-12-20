import { describe, expect, it } from "vitest";
import { planPresence } from "./presenca";

const m = (athleteId: string, isGoalkeeper = false) => ({ athleteId, isGoalkeeper });

describe("planPresence", () => {
  it("lista igual não grava nada", () => {
    expect(planPresence([m("a"), m("b", true)], [m("b", true), m("a")])).toEqual({ add: [], remove: [], goalkeeperOn: [], goalkeeperOff: [] });
  });

  it("separa quem entra e quem sai", () => {
    expect(planPresence([m("a"), m("b")], [m("b"), m("c")])).toEqual({ add: [m("c")], remove: ["a"], goalkeeperOn: [], goalkeeperOff: [] });
  });

  it("quem já estava na lista não entra de novo (mantém time e tier)", () => {
    expect(planPresence([m("a")], [m("a"), m("b")]).add).toEqual([m("b")]);
  });

  it("novo jogador já pode entrar como goleiro", () => {
    expect(planPresence([], [m("a", true)]).add).toEqual([m("a", true)]);
  });

  it("troca de goleiro de quem já estava na lista", () => {
    expect(planPresence([m("a"), m("b", true)], [m("a", true), m("b")])).toEqual({
      add: [],
      remove: [],
      goalkeeperOn: ["a"],
      goalkeeperOff: ["b"],
    });
  });

  it("quem sai da lista não conta como mudança de goleiro", () => {
    expect(planPresence([m("a", true)], [])).toEqual({ add: [], remove: ["a"], goalkeeperOn: [], goalkeeperOff: [] });
  });
});
