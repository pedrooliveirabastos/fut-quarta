import type { NomeIcone } from "./icone-nomes";

export type { NomeIcone };

// Tamanhos permitidos pela identidade.
const TAMANHOS = { 20: "size-5", 24: "size-6", 32: "size-8", 48: "size-12", 96: "size-24" } as const;

/**
 * Ícone de apoio do pacote. A cor vem do texto (uma cor por ícone) e o nome
 * deve aparecer ao lado ou embaixo. Só `vai`, `fora` e `ajustes` podem ficar
 * sozinhos, e nesse caso passe `rotulo`.
 */
export function Icone({
  nome,
  tamanho = 24,
  rotulo,
}: {
  nome: NomeIcone;
  tamanho?: keyof typeof TAMANHOS;
  rotulo?: string;
}) {
  return (
    <svg
      className={`${TAMANHOS[tamanho]} shrink-0`}
      role={rotulo ? "img" : undefined}
      aria-label={rotulo}
      aria-hidden={rotulo ? undefined : true}
    >
      <use href={`/identidade/icones.svg#${nome}`} />
    </svg>
  );
}
