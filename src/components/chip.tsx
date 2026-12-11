import type { ComponentProps } from "react";
import { cx } from "./ui";

export const chipClass = (selected = false) =>
  cx(
    "tipo-apoio inline-flex min-h-toque items-center justify-center gap-2 rounded-full border-2 px-4 font-medium",
    selected ? "border-folha bg-folha text-quase-preto" : "border-divisoria bg-branco text-quase-preto",
  );

/** Botão arredondado para escolher pessoas e opções. */
export function Chip({ selected, className, ...props }: ComponentProps<"button"> & { selected?: boolean }) {
  return <button type="button" aria-pressed={selected} className={cx(chipClass(selected), className)} {...props} />;
}
