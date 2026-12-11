"use client";

import { useState } from "react";
import { buttonClass, cx, FormMessage } from "./ui";
import { useAction, type Result } from "./use-action";

/** Ação que precisa de confirmação: o aviso aparece no próprio lugar, sem janela. */
export function ConfirmButton({
  label,
  warning,
  confirmLabel,
  action,
}: {
  label: string;
  warning: string;
  confirmLabel: string;
  action: () => Promise<Result | void>;
}) {
  const [asking, setAsking] = useState(false);
  const { run, pending, error } = useAction();

  if (!asking) {
    return (
      <button type="button" className={cx(buttonClass("ghost"), "w-full")} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <p role="alert" className="tipo-texto font-semibold">
        {warning}
      </p>
      <FormMessage message={error} />
      <button type="button" disabled={pending} className={cx(buttonClass("ghost"), "w-full")} onClick={() => run(action, () => setAsking(false))}>
        {pending ? "Aguarde…" : confirmLabel}
      </button>
      <button type="button" className="tipo-texto min-h-toque underline underline-offset-4" onClick={() => setAsking(false)}>
        Cancelar
      </button>
    </div>
  );
}
