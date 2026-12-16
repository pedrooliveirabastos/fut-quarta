import Link from "next/link";
import { chipClass } from "./chip";
import type { Funcao } from "@/lib/jornada/estatisticas";

const OPCOES: { key: Funcao; label: string }[] = [
  { key: "linha", label: "Linha" },
  { key: "goleiro", label: "Goleiro" },
];

/** Troca a função das estatísticas: partidas na linha ou no gol. */
export function FuncaoToggle({ funcao, href }: { funcao: Funcao; href: (funcao: Funcao) => string }) {
  return (
    <div role="group" aria-label="Função" className="flex gap-2">
      {OPCOES.map((o) => (
        <Link key={o.key} href={href(o.key)} scroll={false} replace aria-current={o.key === funcao ? "true" : undefined} className={chipClass(o.key === funcao)}>
          {o.label}
        </Link>
      ))}
    </div>
  );
}
