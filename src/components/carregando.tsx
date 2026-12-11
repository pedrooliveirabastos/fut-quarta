import { MeioCampo } from "./topo-campo";

/**
 * Esqueleto mostrado na hora em que se toca num link, enquanto a tela nova vem
 * do servidor. Mesmo desenho do topo das telas (musgo + meio-campo) e blocos
 * chapados em divisória, sem animação de opacidade.
 */
export function Carregando() {
  return (
    <div role="status" aria-label="Carregando" className="flex flex-1 flex-col">
      <div className="overflow-hidden bg-musgo pt-safe">
        <div className="mx-auto w-full max-w-[480px] px-tela pt-4 pb-6">
          <div className="min-h-toque" />
          <div className="mt-8 h-[46px] w-44 rounded-xl bg-musgo-claro" />
        </div>
        <MeioCampo />
      </div>
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-6 px-tela pt-6" aria-hidden>
        <div className="h-24 rounded-2xl bg-divisoria" />
        <ul className="divide-y divide-divisoria border-b border-divisoria">
          {["w-32", "w-40", "w-28"].map((w) => (
            <li key={w} className="flex min-h-16 items-center">
              <div className={`h-4 rounded-full bg-divisoria ${w}`} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
