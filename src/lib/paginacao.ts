// Paginação "Ver mais": o endereço guarda quantos itens mostrar.
export const PAGE_SIZE = 10;
const MAX = 500;

export function shownCount(value: unknown): number {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? Math.min(Math.max(n, PAGE_SIZE), MAX) : PAGE_SIZE;
}
