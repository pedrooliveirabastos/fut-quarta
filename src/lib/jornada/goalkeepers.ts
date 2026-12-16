export type Keeper = { athleteId: string; gkSlot: number | null };

/**
 * Quem está em cada gol no modo fixo. Mesma conta do banco (`fill_goalkeeper_slots`):
 * gol vazio recebe o primeiro goleiro sem gol, por ordem de chegada (a lista já vem assim).
 */
export function goalkeeperSlots<T extends Keeper>(keepers: T[]): { gol1: T | null; gol2: T | null; reserve: T[] } {
  const slots: [T | null, T | null] = [keepers.find((k) => k.gkSlot === 1) ?? null, keepers.find((k) => k.gkSlot === 2) ?? null];
  const free = keepers.filter((k) => k.gkSlot === null);
  for (let i = 0; i < 2; i++) if (!slots[i]) slots[i] = free.shift() ?? null;
  return { gol1: slots[0], gol2: slots[1], reserve: free };
}
