/**
 * Cores dos coletes. Não fazem parte da marca (mudam de um dia para o outro): o admin escolhe
 * de uma paleta fechada, por dia de fut. Cada time tem uma cor padrão e dois times nunca
 * dividem a mesma cor.
 */
export const PALETA = [
  { key: "laranja", label: "Laranja", hex: "#f28c28" },
  { key: "azul", label: "Azul", hex: "#2f6fd6" },
  { key: "amarelo", label: "Amarelo", hex: "#f2c21b" },
  { key: "vermelho", label: "Vermelho", hex: "#d64533" },
  { key: "roxo", label: "Roxo", hex: "#8e44ad" },
  { key: "preto", label: "Preto", hex: "#161a16" },
  { key: "verde", label: "Verde", hex: "#2e9e4f" },
  { key: "rosa", label: "Rosa", hex: "#e86aa6" },
  { key: "celeste", label: "Celeste", hex: "#4fb6e6" },
  { key: "branco", label: "Branco", hex: "#ffffff" },
] as const;

export type CorKey = (typeof PALETA)[number]["key"];
export type CoresDosTimes = Partial<Record<string, string>>;

export const MAX_TIMES = 6;
/** Cor padrão do time n (1 a 6), a mesma de antes da troca de cores existir. */
const PADRAO: CorKey[] = ["laranja", "azul", "amarelo", "vermelho", "roxo", "preto"];

const porChave = new Map<string, (typeof PALETA)[number]>(PALETA.map((c) => [c.key, c]));

/** Lê o json do banco, ignorando o que não for cor da paleta. */
export function lerCores(raw: unknown): CoresDosTimes {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([t, c]) => /^[1-6]$/.test(t) && typeof c === "string" && porChave.has(c)));
}

/** Cor do time: a escolhida ou a padrão. */
export function corDoTime(cores: CoresDosTimes, team: number): (typeof PALETA)[number] {
  const escolhida = cores[String(team)];
  return porChave.get(escolhida ?? "") ?? porChave.get(PADRAO[team - 1] ?? "") ?? PALETA[0];
}

/** Cores de todos os times (1 a 6), com os padrões onde nada foi escolhido. */
export function coresCompletas(cores: CoresDosTimes): Record<string, CorKey> {
  return Object.fromEntries(Array.from({ length: MAX_TIMES }, (_, i) => [String(i + 1), corDoTime(cores, i + 1).key]));
}

/**
 * Dá `cor` ao `team`. Se outro time já usa essa cor, os dois trocam (o outro fica com a que
 * o `team` tinha), então a paleta nunca repete. Devolve o mapa completo.
 */
export function trocarCor(cores: CoresDosTimes, team: number, cor: CorKey): Record<string, CorKey> {
  const completas = coresCompletas(cores);
  const anterior = completas[String(team)];
  const outro = Object.entries(completas).find(([t, c]) => c === cor && t !== String(team));
  if (outro) completas[outro[0]] = anterior;
  completas[String(team)] = cor;
  return completas;
}
