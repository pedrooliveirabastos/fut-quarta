import { describe, expect, it } from "vitest";
import type { Present } from "@/lib/jornada/data";
import { teamsMessage } from "./copy-teams";

const p = (name: string, team: number, isGoalkeeper = false) => ({ athleteId: name, name, userId: null, isGoalkeeper, gkSlot: null, tier: null, tierOrder: null, team }) as Present;

describe("teamsMessage", () => {
  const presence = [p("Drepo", 1), p("Cunha", 1), p("Clark", 2), p("Cezar", 2), p("Lessa", 3), p("Acosta", 3)];

  it("título, depois um time por bloco com uma linha em branco entre eles", () => {
    expect(teamsMessage("2026-12-23", presence, 3, "team")).toBe(
      ["Fut de 23/12", "Time 1: Cunha, Drepo", "", "Time 2: Cezar, Clark", "", "Time 3: Acosta, Lessa"].join("\n"),
    );
  });

  it("goleiro fixo fica de fora da lista do time", () => {
    const withKeeper = [...presence, p("Andrezao", 1, true)];
    expect(teamsMessage("2026-12-23", withKeeper, 3, "fixed")).not.toContain("Andrezao");
    expect(teamsMessage("2026-12-23", withKeeper, 3, "team")).toContain("Time 1: Andrezao, Cunha, Drepo");
  });
});
