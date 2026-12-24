/** `stays`: time que ficou; 0 = os dois saíram; null = empate sem decisão. */
export type PlayedGame = { teamA: number; teamB: number; stays: number | null };

/**
 * Próximo confronto: quem ganha fica, quem sai vai para o fim da fila.
 * Refaz a fila a partir do histórico, então corrigir uma partida corrige a fila.
 *
 * O resultado é [lado A, lado B]. Quem fica mantém o lado da partida anterior e o desafiante
 * assume o outro: com goleiro fixo o goleiro é do lado (gol), então o time que fica segue com
 * o mesmo goleiro, sem precisar trocar lados.
 */
export function nextMatchup(teamCount: number, games: PlayedGame[]): [number, number] {
  const exists = (t: number) => t >= 1 && t <= teamCount;
  let queue = Array.from({ length: teamCount }, (_, i) => i + 1);
  let stayer: number | null = null;
  let stayerOnA = true;

  for (const g of games) {
    queue = queue.filter((t) => t !== g.teamA && t !== g.teamB);
    if (g.stays === 0) {
      stayer = null;
      queue.push(...[g.teamA, g.teamB].filter(exists));
    } else {
      const s: number = g.stays ?? g.teamA;
      stayer = s;
      stayerOnA = s === g.teamA;
      const leaving = s === g.teamA ? g.teamB : g.teamA;
      if (exists(leaving)) queue.push(leaving);
    }
  }

  if (stayer !== null && exists(stayer)) {
    const s = stayer;
    const challenger = queue.filter((t) => t !== s)[0];
    return stayerOnA ? [s, challenger] : [challenger, s];
  }
  return [queue[0], queue[1]];
}
