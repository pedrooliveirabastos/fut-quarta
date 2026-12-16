import Link from "next/link";
import { cx } from "./ui";

const botao = "tipo-apoio inline-flex min-h-toque min-w-11 items-center justify-center rounded-botao border-2 px-3 font-semibold";

function Seta({ sentido }: { sentido: "anterior" | "proxima" }) {
  return (
    <svg viewBox="0 0 12 20" className="h-4 w-2.5" aria-hidden>
      <path d={sentido === "anterior" ? "M10 2L2 10L10 18" : "M2 2L10 10L2 18"} fill="none" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}

/**
 * Paginação fixa no rodapé das listas: total de itens à esquerda e, com mais de uma
 * página, anterior, "2 de 5" e próxima. `comAbas` sobe a barra para ficar acima das
 * abas (Peladas, Estatísticas, Perfil).
 */
export function PaginacaoRodape({
  total,
  page,
  size,
  href,
  singular,
  plural,
  comAbas = false,
}: {
  total: number;
  page: number;
  size: number;
  href: (page: number) => string;
  singular: string;
  plural: string;
  comAbas?: boolean;
}) {
  const pages = Math.max(1, Math.ceil(total / size));

  return (
    <>
      {/* reserva o espaço da barra fixa para o fim da lista não ficar escondido */}
      <div aria-hidden className={comAbas ? "h-16" : "h-20"} />
      <nav
        aria-label="Paginação"
        className={cx(
          "fixed inset-x-0 z-10 border-t border-divisoria bg-branco",
          comAbas ? "bottom-[calc(4.0625rem+env(safe-area-inset-bottom,0px))]" : "bottom-0 pb-safe",
        )}
      >
        <div className="mx-auto flex min-h-14 max-w-[480px] items-center justify-between gap-3 px-tela">
          <p className="tipo-apoio">
            <span className="font-semibold">{total}</span> {total === 1 ? singular : plural}
          </p>
          {pages > 1 && (
            <div className="flex items-center gap-2">
              {page > 1 ? (
                <Link href={href(page - 1)} rel="prev" aria-label="Página anterior" className={cx(botao, "border-musgo bg-branco text-quase-preto")}>
                  <Seta sentido="anterior" />
                </Link>
              ) : (
                <span aria-hidden className={cx(botao, "border-divisoria bg-divisoria text-texto-apoio")}>
                  <Seta sentido="anterior" />
                </span>
              )}
              <p className="tipo-apoio min-w-16 text-center font-semibold" aria-current="page">
                {page} de {pages}
              </p>
              {page < pages ? (
                <Link href={href(page + 1)} rel="next" aria-label="Próxima página" className={cx(botao, "border-musgo bg-branco text-quase-preto")}>
                  <Seta sentido="proxima" />
                </Link>
              ) : (
                <span aria-hidden className={cx(botao, "border-divisoria bg-divisoria text-texto-apoio")}>
                  <Seta sentido="proxima" />
                </span>
              )}
            </div>
          )}
        </div>
      </nav>
    </>
  );
}
