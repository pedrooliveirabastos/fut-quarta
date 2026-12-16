// Paginação por página: o endereço guarda o número (?p=2) e a barra mostra o total de itens.
export const PAGE_SIZE = 10;

/** Número da página pedido no endereço (?p=), sempre entre 1 e a última. */
export function pageNumber(value: unknown, total: number, size: number): number {
  const pages = Math.max(1, Math.ceil(total / size));
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? Math.min(Math.max(n, 1), pages) : 1;
}
