import { cx } from "./ui";

// Classes escritas por extenso para o Tailwind encontrá-las.
const COLORS = ["", "bg-colete-1", "bg-colete-2", "bg-colete-3", "bg-colete-4", "bg-colete-5", "bg-colete-6"];

export const teamName = (team: number) => `Time ${team}`;

/** Ponto de 12px com contorno branco ao lado do nome do time. */
export function Colete({ team }: { team: number }) {
  return (
    <span
      className={cx("inline-block size-4 shrink-0 rounded-full border-2 border-branco outline-1 outline-divisoria", COLORS[team])}
      aria-hidden
    />
  );
}
