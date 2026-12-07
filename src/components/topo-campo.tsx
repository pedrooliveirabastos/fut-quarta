import type { ReactNode } from "react";

/** Topo musgo de toda tela com informação: título, apoio e o meio-campo. */
export function Topo({
  titulo,
  children,
  numero,
  legenda,
}: {
  titulo: ReactNode;
  children?: ReactNode;
  numero?: ReactNode;
  legenda?: string;
}) {
  return (
    <div className="sobre-musgo overflow-hidden bg-musgo text-branco">
      <div className="mx-auto w-full max-w-[480px] px-tela pt-2 pb-5 text-center">
        <h1 className="tipo-tela first-letter:uppercase">{titulo}</h1>
        {children}
      </div>
      <MeioCampo numero={numero} legenda={legenda} />
    </div>
  );
}

/** Coluna de conteúdo sobre branco. */
export function Conteudo({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-[480px] flex-col gap-6 px-tela pt-6">{children}</div>;
}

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
      {/* nunca encolhe abaixo de 390px, para o número não encostar no círculo */}
      <svg
        viewBox="0 0 390 172"
        className="relative left-1/2 block w-[max(100%,390px)] max-w-none -translate-x-1/2 overflow-visible text-musgo-claro"
        aria-hidden
      >
        <g fill="none" stroke="currentColor" strokeWidth="22">
          <circle cx="195" cy="161" r="150" />
          <path d="M-2000 161H2390" />
        </g>
      </svg>
      {/* o número fica dentro do círculo, a mais de 8px da linha */}
      <p className="absolute inset-x-0 bottom-[17%] flex flex-col items-center text-branco">
        <span className="tipo-destaque">{numero}</span>
        {legenda && <span className="tipo-apoio">{legenda}</span>}
      </p>
    </div>
  );
}
