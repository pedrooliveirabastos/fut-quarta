type ComTier = { name: string; tier: number | null; tierOrder: number | null };

/**
 * Jogadores de um time em ordem de tier (T1 primeiro). No mesmo tier vale a ordem de
 * habilidade que o admin definiu e, na falta dela, o nome. Quem não tem tier (ex.: goleiro
 * que acompanha o time) vai para o fim. Não altera a lista recebida.
 */
export function ordenarPorTier<T extends ComTier>(players: T[]): T[] {
  return [...players].sort(
    (a, b) =>
      (a.tier ?? Infinity) - (b.tier ?? Infinity) ||
      (a.tierOrder ?? Infinity) - (b.tierOrder ?? Infinity) ||
      a.name.localeCompare(b.name),
  );
}
