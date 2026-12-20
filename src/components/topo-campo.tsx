import type { ReactNode } from "react";
import Link from "next/link";
import { MarcaQ } from "./logo";

/** Topo musgo de toda tela com informação: título, apoio e o meio-campo. */
export function Topo({
  titulo,
  children,
  numero,
  legenda,
  voltar,
}: {
  titulo: ReactNode;
  children?: ReactNode;
  numero?: ReactNode;
  legenda?: string;
  voltar?: VoltarProps;
}) {
  return (
    <div className="sobre-musgo overflow-hidden bg-musgo pt-safe text-branco">
      <div className="mx-auto w-full max-w-[480px] px-tela pt-4 pb-5 text-center">
        {voltar && <Voltar {...voltar} />}
        <div className="flex items-center justify-between gap-4 text-left">
          <h1 className="tipo-tela first-letter:uppercase">{titulo}</h1>
          <MarcaQ className="-mr-1 size-8" />
        </div>
        {children}
      </div>
      <MeioCampo numero={numero} legenda={legenda} />
    </div>
  );
}

export type VoltarProps = {
  href: string;
  label: string;
  /** Devolve true para segurar a ida (ex.: abrir a confirmação de sair sem salvar). */
  segurar?: () => boolean;
};

export function Voltar({ href, label, segurar }: VoltarProps) {
  return (
    <Link
      href={href}
      // só há função onde há guarda (tela de cliente); nas telas de servidor não passa nada
      onClick={
        segurar
          ? (e) => {
              if (segurar()) e.preventDefault();
            }
          : undefined
      }
      className="tipo-texto flex min-h-toque items-center gap-2"
    >
      <svg viewBox="0 0 12 20" className="h-4 w-2.5" aria-hidden>
        <path d="M10 2L2 10L10 18" fill="none" stroke="currentColor" strokeWidth="3" />
      </svg>
      {label}
    </Link>
  );
}

/**
 * Topo das telas da jornada: link de voltar (só nas telas de dentro), título à
 * esquerda, o Q na outra ponta da linha e o meio-campo. Fica fixo no alto da tela
 * enquanto a lista rola por baixo.
 */
export function TopoPagina({
  titulo,
  voltar,
  children,
  menor = false,
}: {
  titulo: ReactNode;
  voltar?: VoltarProps;
  children?: ReactNode;
  /** Título um degrau abaixo, para nomes (o da pelada). */
  menor?: boolean;
}) {
  return (
    <header className="sobre-musgo sticky top-0 z-20 bg-musgo pt-safe text-branco">
      <div className="mx-auto flex w-full max-w-[480px] flex-col items-start px-tela pt-1 pb-4">
        {voltar && <Voltar {...voltar} />}
        <div className={`flex w-full items-center justify-between gap-4 ${voltar ? "" : "mt-2"}`}>
          <h1 className={menor ? "tipo-time" : "tipo-abertura"}>{titulo}</h1>
          <MarcaQ className={menor ? "-mr-1.5 size-11" : "-mr-2 size-13"} />
        </div>
        {children}
      </div>
      <MeioCampo />
    </header>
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
