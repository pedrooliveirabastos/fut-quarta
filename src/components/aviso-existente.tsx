import type { ReactNode } from "react";
import type { Conflito } from "@/lib/jogador-existente";

/**
 * Aviso de que o nome ou o apelido digitado já é de um jogador. Quem ainda não está na
 * pelada ganha a ação (`acao`, ex.: "Adicionar"); quem já está, só o aviso.
 */
export function AvisoExistente({
  conflitos,
  acao,
}: {
  conflitos: Conflito[];
  acao?: (jogadorId: string, nome: string) => ReactNode;
}) {
  if (conflitos.length === 0) return null;
  return (
    <ul role="status" className="flex flex-col gap-2">
      {conflitos.map(({ jogador, motivo }) => (
        <li
          key={jogador.id}
          className="flex items-center justify-between gap-3 border-l-2 border-musgo pl-3"
        >
          <p className="tipo-apoio min-w-0 font-semibold break-words">
            Já existe um jogador com esse {motivo}: {jogador.name}
            {jogador.nickname !== jogador.name && ` (${jogador.nickname})`}.
            {jogador.naPelada ? " Ele já está nesta pelada." : ""}
          </p>
          {!jogador.naPelada && acao?.(jogador.id, jogador.name)}
        </li>
      ))}
    </ul>
  );
}
