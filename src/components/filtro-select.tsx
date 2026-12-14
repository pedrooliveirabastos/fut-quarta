"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { campoClass, cx } from "./ui";

/** Filtro em lista do próprio celular: escolher já aplica. */
export function FiltroSelect({
  label,
  value,
  options,
}: {
  label: string;
  value: string;
  options: { value: string; label: string; href: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <label className="tipo-apoio flex min-w-0 flex-col gap-1.5 font-medium" aria-busy={pending}>
      {label}
      <select
        className={cx(campoClass, "w-full border-texto-apoio")}
        value={value}
        onChange={(e) => {
          const chosen = options.find((o) => o.value === e.target.value);
          if (chosen) startTransition(() => router.push(chosen.href, { scroll: false }));
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
