import type { ReactNode } from "react";

// Linhas do campo como chão e divisa: musgo claro, sempre atrás, nunca sob texto.
// Medidas do pacote (linhas/circulo-meio-campo.svg): tela de 390, traço 22, raio 150.

/**
 * Fecho do topo musgo: o meio-campo separa o topo da lista branca. Com
 * `numero`, o círculo central aparece atrás e guarda o número principal.
 * Use dentro de um bloco `bg-musgo overflow-hidden`.
 */
export function MeioCampo({ numero, legenda }: { numero?: ReactNode; legenda?: string }) {
  if (numero === undefined) return <div className="h-[22px] bg-musgo-claro" />;

  return (
    <div className="relative mx-auto w-full max-w-[480px]">
      <svg viewBox="0 0 390 172" className="block w-full overflow-visible text-musgo-claro" aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth="22">
          <circle cx="195" cy="161" r="150" />
          <path d="M-2000 161H2390" />
        </g>
      </svg>
      {/* o número fica dentro do círculo, a mais de 8px da linha */}
      <p className="absolute inset-x-0 bottom-[19%] flex flex-col items-center text-branco">
        <span className="tipo-destaque">{numero}</span>
        {legenda && <span className="tipo-apoio">{legenda}</span>}
      </p>
    </div>
  );
}
