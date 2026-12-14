import { describe, expect, it } from "vitest";
import { mensagem, type Aviso } from "./mensagem";

const aviso: Aviso = {
  pelada_id: "abc",
  day: "2026-12-09",
  kind: "votacao_aberta",
  voted_mvp: false,
  voted_bagre: false,
  games: 6,
  goals: 2,
  assists: 1,
  wins: 3,
};

describe("mensagem", () => {
  it("resume o dia ao abrir a votação", () => {
    expect(mensagem(aviso)).toMatchObject({
      body: "Fut de 09/12: você teve 2 gols, 1 assistência e 3 vitórias.",
      url: "/dias/abc",
    });
  });
  it("omite o que foi zero", () => {
    expect(mensagem({ ...aviso, goals: 0, wins: 0 }).body).toContain("você teve 1 assistência.");
    expect(mensagem({ ...aviso, goals: 0, assists: 0, wins: 0 }).body).toContain("6 partidas");
    expect(mensagem({ ...aviso, games: 0, goals: 0, assists: 0, wins: 0 }).body).toBe("A votação do fut de 09/12 começou.");
  });
  it("lembra só o voto que falta", () => {
    const lembrete = { ...aviso, kind: "votacao_acabando" };
    expect(mensagem(lembrete).body).toContain("no MVP e no bagre");
    expect(mensagem({ ...lembrete, voted_mvp: true })).toMatchObject({
      body: "Menos de 2 horas para votar no bagre do fut de 09/12.",
      url: "/dias/abc/votar",
    });
  });
});
