import type { ComponentProps, ReactNode } from "react";
import { cx } from "./ui";

/** Lista sobre branco: linhas simples com divisória de 1px, sem cartão. */
export function Lista({ className, ...props }: ComponentProps<"ul">) {
  return <ul className={cx("divide-y divide-divisoria border-b border-divisoria", className)} {...props} />;
}

/** Linha de lista. O estado vem escrito à direita (ex.: "aberta", "vai"). */
export function LinhaLista({ titulo, apoio, estado }: { titulo: ReactNode; apoio?: ReactNode; estado?: ReactNode }) {
  // em tela estreita o estado passa para a linha de baixo em vez de espremer o título
  return (
    <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
      <div className="min-w-36 flex-1">
        <p className="tipo-texto font-semibold break-words">{titulo}</p>
        {apoio && <p className="tipo-apoio text-texto-apoio">{apoio}</p>}
      </div>
      {estado}
    </div>
  );
}
