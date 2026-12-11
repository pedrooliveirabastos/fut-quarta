import { addDays } from "../datetime";

export const PERIODS = [
  { key: "semana", label: "Semana" },
  { key: "mes", label: "Mês" },
  { key: "semestre", label: "Semestre" },
  { key: "ano", label: "Ano" },
  { key: "geral", label: "Geral" },
] as const;
export type Period = (typeof PERIODS)[number]["key"];

export const parsePeriod = (value: unknown): Period =>
  PERIODS.find((p) => p.key === value)?.key ?? "mes";

const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Intervalo de datas (inclusive) do período que contém `today` ("AAAA-MM-DD"). */
export function periodRange(period: Period, today: string): { from?: string; to?: string; label: string } {
  const [year, month] = today.split("-").map(Number);
  if (period === "semana") {
    const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
    const from = addDays(today, -((weekday + 6) % 7)); // segunda
    return { from, to: addDays(from, 6), label: "Esta semana" };
  }
  if (period === "mes") {
    return {
      from: `${year}-${pad(month)}-01`,
      to: `${year}-${pad(month)}-${lastDay(year, month)}`,
      label: `${MONTHS[month - 1]} de ${year}`,
    };
  }
  if (period === "semestre") {
    const first = month <= 6;
    return {
      from: `${year}-${first ? "01" : "07"}-01`,
      to: `${year}-${first ? "06-30" : "12-31"}`,
      label: `${first ? "1º" : "2º"} semestre de ${year}`,
    };
  }
  if (period === "ano") return { from: `${year}-01-01`, to: `${year}-12-31`, label: String(year) };
  return { label: "Desde o começo" };
}

/** Aproveitamento = vitórias ÷ partidas jogadas (na linha). */
export const winRate = (wins: number, games: number) => (games ? Math.round((wins / games) * 100) : 0);
