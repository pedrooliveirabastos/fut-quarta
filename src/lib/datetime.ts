// O grupo joga no Brasil: "hoje" é o dia em São Paulo.
export const APP_TIMEZONE = "America/Sao_Paulo";

// Datas de pelada são só o dia ("2026-12-16"). Meio-dia UTC evita virar o dia.
const asDate = (day: string) => new Date(`${day}T12:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);

/** Hoje, no formato "AAAA-MM-DD". */
export function today(now = new Date()): string {
  // en-CA formata como AAAA-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIMEZONE }).format(now);
}

export function addDays(day: string, days: number): string {
  const date = asDate(day);
  date.setUTCDate(date.getUTCDate() + days);
  return toDay(date);
}

/** A quarta-feira de `day` em diante (o próprio dia, se for quarta). */
export function nextWednesday(day: string): string {
  return addDays(day, (3 - asDate(day).getUTCDay() + 7) % 7);
}

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", ...options }).format(asDate(day));

/** "16/12" */
export function formatDayMonth(day: string): string {
  return format(day, { day: "2-digit", month: "2-digit" });
}

/** "Qua, 16/12" */
export function formatDayShort(day: string): string {
  const weekday = format(day, { weekday: "short" }).replace(".", "");
  return `${capitalize(weekday)}, ${formatDayMonth(day)}`;
}

/** "Quarta, 16/12" */
export function formatDayLong(day: string): string {
  const weekday = format(day, { weekday: "long" }).replace("-feira", "");
  return `${capitalize(weekday)}, ${formatDayMonth(day)}`;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "qui, 17/12 às 22:30" */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("pt-BR", { timeZone: APP_TIMEZONE, ...options }).format(date);
  return `${part({ weekday: "short" }).replace(".", "")}, ${part({ day: "2-digit", month: "2-digit" })} às ${part({ hour: "2-digit", minute: "2-digit" })}`;
}
