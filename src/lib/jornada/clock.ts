/** 452000 -> "07:32" */
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/**
 * Tempo de jogo no instante `now` (relógio do servidor): o acumulado até a
 * última pausa mais o trecho rolando desde `runningSince`.
 */
export function elapsedAt(game: { elapsedMs: number; runningSince: string | null }, now: number): number {
  const running = game.runningSince ? Math.max(0, now - new Date(game.runningSince).getTime()) : 0;
  return game.elapsedMs + running;
}
