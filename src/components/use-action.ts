"use client";

import { useState, useTransition } from "react";

export type Result = { ok: boolean; message?: string };

/** Executa uma Server Action a partir de um clique, com estado de espera e erro. */
export function useAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function run(action: () => Promise<Result | void>, onSuccess?: () => void) {
    setError(undefined);
    startTransition(async () => {
      const result = await action();
      if (result && !result.ok) setError(result.message ?? "Não deu certo. Tente de novo.");
      else onSuccess?.();
    });
  }

  return { run, pending, error };
}
