import Link from "next/link";
import { buttonClass, cx } from "./ui";

/** Botão de paginação: mostra mais itens sem voltar para o topo. */
export function VerMais({ href }: { href: string }) {
  return (
    <Link href={href} scroll={false} replace className={cx(buttonClass("ghost"), "w-full shrink-0")}>
      Ver mais
    </Link>
  );
}
