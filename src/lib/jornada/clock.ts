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

/**
 * Tempo que falta para a partida acabar (nunca negativo). O cronômetro é regressivo:
 * `durationS` é o tempo total, e cada "+1 min" aumenta esse total.
 */
export function remainingAt(
  game: { durationS: number; elapsedMs: number; runningSince: string | null },
  now: number,
): number {
  return Math.max(0, game.durationS * 1000 - elapsedAt(game, now));
}

/** 419100 -> "07:00": arredonda para cima, para o zero chegar junto com o fim do tempo. */
export function formatRemaining(ms: number): string {
  return formatClock(Math.ceil(ms / 1000) * 1000);
}
