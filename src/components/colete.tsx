import { corDoTime } from "@/lib/jornada/cores";
import { cx } from "./ui";

export const teamName = (team: number) => `Time ${team}`;

/**
 * Ponto de 12px com contorno branco ao lado do nome do time. A cor vem da variável
 * `--colete-N` que o layout do dia define (cor escolhida pelo admin); sem ela, vale a padrão.
 */
export function Colete({ team }: { team: number }) {
  return (
    <span
      className={cx("inline-block size-4 shrink-0 rounded-full border-2 border-branco outline-1 outline-divisoria")}
      style={{ backgroundColor: `var(--colete-${team}, ${corDoTime({}, team).hex})` }}
      aria-hidden
    />
  );
}
