import { describe, expect, it } from "vitest";
import { enquadrar, zoomDe, ZOOM_MAX } from "./foto";

describe("enquadramento da foto", () => {
  it("zoom 1 pega o maior quadrado, centrado", () => {
    expect(enquadrar(400, 300, 1, 200, 150)).toEqual({ side: 300, cx: 200, cy: 150 });
  });
  it("mais zoom aproxima: o quadrado encolhe", () => {
    expect(enquadrar(400, 300, 2, 200, 150).side).toBe(150);
  });
  it("o recorte nunca sai da imagem", () => {
    const c = enquadrar(400, 300, 2, -50, 9999);
    expect(c.cx - c.side / 2).toBeGreaterThanOrEqual(0);
    expect(c.cy + c.side / 2).toBeLessThanOrEqual(300);
    expect(c.cx).toBe(75);
    expect(c.cy).toBe(225);
  });
  it("em zoom 1 numa foto retrato só dá para andar na vertical", () => {
    const c = enquadrar(300, 400, 1, 10, 50);
    expect(c.cx).toBe(150);
    expect(c.cy).toBe(150);
  });
  it("limita o zoom", () => {
    expect(enquadrar(400, 400, 99, 200, 200).side).toBe(400 / ZOOM_MAX);
    expect(enquadrar(400, 400, 0.1, 200, 200).side).toBe(400);
  });
  it("zoomDe devolve o zoom usado", () => expect(zoomDe(400, 300, enquadrar(400, 300, 2.5, 200, 150))).toBeCloseTo(2.5));
});
