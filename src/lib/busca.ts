/** Nome padrão do campo de busca de jogador: o mesmo em todas as telas. */
export const BUSCA_JOGADOR = {
  label: "Buscar jogador por nome ou apelido",
  placeholder: "Buscar por nome ou apelido",
} as const;

/** Busca sem acento e sem diferenciar maiúscula. */
export const buscaKey = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
