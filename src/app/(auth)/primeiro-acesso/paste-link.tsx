"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass, campoClass, cx } from "@/components/ui";

/** Quem recebeu o link mas não consegue abri-lo cola aqui. Aceita o endereço inteiro ou só o código. */
export function PasteLink() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string>();

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const token = value.match(/[0-9a-f]{64}/i)?.[0].toLowerCase();
        if (!token) return setError("Não achei o link aí. Cole o endereço inteiro que o admin mandou.");
        router.push(`/primeiro-acesso/${token}`);
      }}
    >
      <label htmlFor="paste-link" className="tipo-apoio font-medium">
        Já tem o link? Cole aqui
      </label>
      <div className="flex gap-2">
        <input
          id="paste-link"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(undefined);
          }}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={cx(campoClass, "min-w-0 flex-1 border-texto-apoio")}
        />
        <button type="submit" disabled={value.trim().length < 20} className={buttonClass("compact")}>
          Abrir
        </button>
      </div>
      {error && <p role="alert" className="tipo-apoio font-semibold">{error}</p>}
    </form>
  );
}
