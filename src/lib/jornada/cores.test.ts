import { describe, expect, it } from "vitest";
import { corDoTime, coresCompletas, lerCores, trocarCor } from "./cores";

describe("cores dos times", () => {
  it("sem escolha, cada time tem a cor padrão", () => {
    expect(corDoTime({}, 1).key).toBe("laranja");
    expect(corDoTime({}, 2).key).toBe("azul");
    expect(corDoTime({}, 6).key).toBe("preto");
  });
  it("a cor escolhida vale no lugar da padrão", () => {
    expect(corDoTime({ "1": "verde" }, 1).key).toBe("verde");
  });
  it("ignora o que não é da paleta", () => {
    expect(lerCores({ "1": "verde", "7": "azul", "2": "neon", "3": 5 })).toEqual({ "1": "verde" });
    expect(lerCores(null)).toEqual({});
    expect(lerCores([])).toEqual({});
  });
  it("trocar para uma cor livre só muda o time", () => {
    const c = trocarCor({}, 1, "verde");
    expect(c["1"]).toBe("verde");
    expect(c["2"]).toBe("azul");
  });
  it("trocar para a cor de outro time troca os dois, sem repetir cor", () => {
    const c = trocarCor({}, 1, "azul");
    expect(c["1"]).toBe("azul");
    expect(c["2"]).toBe("laranja");
    expect(new Set(Object.values(c)).size).toBe(6);
  });
  it("devolve sempre os seis times", () => expect(Object.keys(coresCompletas({}))).toHaveLength(6));
});
