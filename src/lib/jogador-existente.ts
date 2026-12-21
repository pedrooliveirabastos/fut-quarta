/** Jogador que já existe no sistema, para avisar antes de criar um repetido. */
export type Existente = {
  id: string;
  name: string;
  nickname: string;
  naPelada: boolean;
};
export type Conflito = { jogador: Existente; motivo: "nome" | "apelido" };

/** Mesma chave do banco (private.name_key): sem acento, sem diferenciar caixa, espaços colapsados. */
export const nomeKey = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/**
 * Quem já tem o nome ou o apelido que está sendo digitado. Espelha a regra de create_player:
 * nome e apelido valem como login, então o nome novo não pode ser o nome nem o apelido de
 * ninguém, e o apelido novo também não (exceto igual ao próprio nome novo).
 */
export function acharConflitos(
  name: string,
  nickname: string,
  existentes: Existente[],
): Conflito[] {
  const nome = nomeKey(name);
  const apelido = nomeKey(nickname);
  const out: Conflito[] = [];
  for (const jogador of existentes) {
    const n = nomeKey(jogador.name);
    const a = nomeKey(jogador.nickname);
    if (nome.length >= 2 && (nome === n || nome === a))
      out.push({ jogador, motivo: "nome" });
    else if (
      apelido.length >= 2 &&
      apelido !== nome &&
      (apelido === n || apelido === a)
    )
      out.push({ jogador, motivo: "apelido" });
  }
  return out;
}
