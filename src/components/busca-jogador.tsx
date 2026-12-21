"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { BUSCA_JOGADOR } from "@/lib/busca";
import { campoClass, cx } from "./ui";

/**
 * Campo de busca de jogador que filtra a lista enquanto você digita, sem botão e sem Enter.
 * A lista vem do servidor, então o termo vai para o endereço (?q=) depois de uma pausa
 * curta na digitação; os outros filtros da tela e a ordem são mantidos, e a página volta
 * para a primeira.
 */
export function BuscaJogador({
  param = "q",
  reset = ["p"],
  defaultValue = "",
  className,
}: {
  /** parâmetro do endereço que guarda o termo */
  param?: string;
  /** parâmetros que voltam ao começo quando o termo muda (a página) */
  reset?: string[];
  defaultValue?: string;
  className?: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(defaultValue);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function go(text: string) {
    const url = new URL(window.location.href);
    const term = text.trim().slice(0, 40);
    if (term) url.searchParams.set(param, term);
    else url.searchParams.delete(param);
    for (const key of reset) url.searchParams.delete(key);
    const next = url.pathname + url.search;
    if (next === window.location.pathname + window.location.search) return;
    startTransition(() => router.replace(next, { scroll: false }));
  }

  return (
    <input
      type="search"
      value={value}
      onChange={(e) => {
        setValue(e.target.value);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => go(e.target.value), 250);
      }}
      aria-label={BUSCA_JOGADOR.label}
      aria-busy={pending}
      placeholder={BUSCA_JOGADOR.placeholder}
      className={cx(campoClass, "min-w-0 border-texto-apoio", className)}
    />
  );
}
