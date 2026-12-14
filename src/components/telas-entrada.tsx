import type { ReactNode } from "react";
import { Logo, MarcaQ } from "./logo";
import { MeioCampo } from "./topo-campo";

const coluna = "mx-auto w-full max-w-[480px] px-tela";

/**
 * Abertura: Q branco gigante (icone/q-branco.svg, traço de 92px) cortado pelas
 * bordas, com o texto fora dele. Único lugar, além de logo e ícone, com linha branca.
 */
export function Abertura({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <>
      {/* o Q é cortado abaixo da área segura: a barra do iPhone tem texto branco */}
      <div className="bg-musgo pt-safe">
        <div className="overflow-hidden">
          <div className="relative mx-auto aspect-[390/256] w-full max-w-[480px]">
            <svg viewBox="0 0 120 120" className="absolute top-[-56.25%] left-[-16.4%] h-auto w-[166.4%] max-w-none text-branco" aria-hidden>
              <g fill="none" stroke="currentColor" strokeWidth="17">
                <circle cx="55" cy="55" r="32" />
                <path d="M55 55L97 97" />
              </g>
            </svg>
          </div>
        </div>
      </div>
      <div className={`${coluna} flex flex-col gap-6 py-8`}>
        <Logo cor="musgo" className="w-40" />
        <h1 className="tipo-tela">{titulo}</h1>
        {children}
      </div>
    </>
  );
}

/** Demais telas de entrada (cadastro e senha): título com o Q e meio-campo. */
export function TelaEntrada({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <>
      <div className="overflow-hidden bg-musgo pt-safe text-branco">
        <div className={`${coluna} flex flex-col gap-6 pt-6 pb-5`}>
          <div className="flex items-center justify-between gap-4">
            <h1 className="tipo-tela">{titulo}</h1>
            <MarcaQ className="-mr-1 size-8" />
          </div>
        </div>
        <MeioCampo />
      </div>
      <div className={`${coluna} py-8`}>{children}</div>
    </>
  );
}
