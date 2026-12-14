import { describe, expect, it } from "vitest";
import { addMonths, formatMonth, monthDays } from "./datetime";

describe("calendário", () => {
  it("anda meses sem pular fevereiro", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-12-16", 1)).toBe("2027-01-16");
    expect(addMonths("2026-01-16", -1)).toBe("2025-12-16");
  });

  it("monta o mês começando no domingo", () => {
    const days = monthDays("2026-12"); // 1º de dezembro de 2026 é terça
    expect(days.slice(0, 3)).toEqual([null, null, "2026-12-01"]);
    expect(days.at(-1)).toBe("2026-12-31");
    expect(days).toHaveLength(33);
  });

  it("escreve o nome do mês", () => {
    expect(formatMonth("2026-03")).toBe("Março 2026");
  });
});
