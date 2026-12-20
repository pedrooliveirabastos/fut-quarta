export type FieldPlayer = { athleteId: string; team: number; isOut: boolean };

/**
 * Quem faz gol ou assistência pelo `team` precisa estar na partida por esse time.
 * Quem nunca entrou na partida "completa" o time: entra sem tirar ninguém. Quem já
 * tem lugar na partida por outro time não pode ser levado para este (nem quem saiu).
 */
export function planFillIns(
  players: FieldPlayer[],
  team: number,
  athleteIds: (string | null)[],
): { add: string[] } | { error: string } {
  const add: string[] = [];
  for (const id of new Set(athleteIds)) {
    if (!id) continue;
    const current = players.find((p) => p.athleteId === id);
    if (!current) add.push(id);
    else if (current.team !== team) return { error: "Esse jogador está no outro time nesta partida." };
  }
  return { add };
}
