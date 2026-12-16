// Paginação "Ver mais": o endereço guarda quantos itens mostrar.
export const PAGE_SIZE = 10;
const MAX = 500;

export function shownCount(value: unknown): number {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? Math.min(Math.max(n, PAGE_SIZE), MAX) : PAGE_SIZE;
}

/** Número da página pedido no endereço (?p=), sempre entre 1 e a última. */
export function pageNumber(value: unknown, total: number, size: number): number {
  const pages = Math.max(1, Math.ceil(total / size));
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? Math.min(Math.max(n, 1), pages) : 1;
}
