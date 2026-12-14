"use client";

import { buttonClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { startNextGameAction } from "./actions";

export function StartButton({ peladaId, label }: { peladaId: string; label: string }) {
  const { run, pending, error } = useAction();
  return (
    <div className="flex flex-col gap-2">
      <FormMessage message={error} />
      <button type="button" disabled={pending} className={cx(buttonClass("primary"), "w-full")} onClick={() => run(() => startNextGameAction(peladaId))}>
        {pending ? "Aguarde…" : label}
      </button>
    </div>
  );
}
