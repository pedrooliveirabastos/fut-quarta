import { describe, expect, it } from "vitest";
import { acharConflitos, type Existente } from "@/lib/jogador-existente";

const e = (
  id: string,
  name: string,
  nickname: string,
  naPelada = false,
): Existente => ({ id, name, nickname, naPelada });
const lista = [
  e("1", "Lucas Acosta", "Acosta"),
  e("2", "Pedro Sanchez", "Pedrao", true),
];

describe("acharConflitos", () => {
  it("nome igual ao de alguém, sem acento nem caixa", () => {
    expect(acharConflitos("  lucas   ACOSTA ", "xyz", lista)).toEqual([
      { jogador: lista[0], motivo: "nome" },
    ]);
  });
  it("apelido igual ao de alguém", () => {
    expect(
      acharConflitos("Outro Nome", "pedrão".replace("ã", "a"), lista),
    ).toEqual([{ jogador: lista[1], motivo: "apelido" }]);
  });
  it("nome novo igual ao apelido de alguém também conflita", () => {
    expect(acharConflitos("Acosta", "Novo", lista)).toEqual([
      { jogador: lista[0], motivo: "nome" },
    ]);
  });
  it("apelido igual ao próprio nome novo é permitido", () => {
    expect(acharConflitos("Cezar", "Cezar", lista)).toEqual([]);
  });
  it("sem coincidência ou texto curto, nada", () => {
    expect(acharConflitos("Fulano", "Ful", lista)).toEqual([]);
    expect(acharConflitos("a", "b", lista)).toEqual([]);
  });
});
