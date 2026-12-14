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

/** Mesmo dia em outro mês; 31/01 + 1 mês vira o último dia de fevereiro. */
export function addMonths(day: string, months: number): string {
  const [year, month, date] = day.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return toDay(new Date(Date.UTC(year, month - 1 + months, Math.min(date, last), 12)));
}

/** Células de um mês ("AAAA-MM") começando no domingo; null = espaço antes do dia 1. */
export function monthDays(month: string): (string | null)[] {
  const first = `${month}-01`;
  const blanks: null[] = Array(asDate(first).getUTCDay()).fill(null);
  const next = addMonths(first, 1);
  const days: string[] = [];
  for (let day = first; day < next; day = addDays(day, 1)) days.push(day);
  return [...blanks, ...days];
}

/** A quarta-feira de `day` em diante (o próprio dia, se for quarta). */
export function nextWednesday(day: string): string {
  return addDays(day, (3 - asDate(day).getUTCDay() + 7) % 7);
}

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", ...options }).format(asDate(day));

/** "Dezembro 2026" */
export function formatMonth(month: string): string {
  const day = `${month}-01`;
  return `${capitalize(format(day, { month: "long" }))} ${month.slice(0, 4)}`;
}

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
