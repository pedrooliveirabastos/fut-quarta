import type { ComponentProps, ReactNode } from "react";
import { cx } from "./ui";

/** Lista sobre branco: linhas simples com divisória de 1px, sem cartão. */
export function Lista({ className, ...props }: ComponentProps<"ul">) {
  return <ul className={cx("divide-y divide-divisoria border-b border-divisoria", className)} {...props} />;
}

/** Linha de lista. O estado vem escrito à direita (ex.: "aberta", "vai"). */
export function LinhaLista({ titulo, apoio, estado }: { titulo: ReactNode; apoio?: ReactNode; estado?: ReactNode }) {
  return (
    <div className="flex min-h-16 items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="tipo-texto font-semibold first-letter:uppercase">{titulo}</p>
        {apoio && <p className="tipo-apoio truncate text-texto-apoio">{apoio}</p>}
      </div>
      {estado}
    </div>
  );
}
