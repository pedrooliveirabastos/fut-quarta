// O grupo joga no Brasil. Desde 2019 não há horário de verão, então o
// offset de São Paulo é fixo em -03:00.
export const APP_TIMEZONE = "America/Sao_Paulo";
const APP_UTC_OFFSET = "-03:00";

/** "2026-12-09T20:30" (hora local do grupo) -> ISO UTC. */
export function localInputToIso(value: string): string {
  const date = new Date(`${value}:00${APP_UTC_OFFSET}`);
  if (Number.isNaN(date.getTime())) throw new Error("Data inválida");
  return date.toISOString();
}

export function formatMatchDate(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: APP_TIMEZONE,
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
