"use client";

/** Seletor − número + da identidade. */
export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
  suffix = "",
  disabled,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
  suffix?: string;
  disabled?: boolean;
}) {
  const button =
    "tipo-tela flex size-14 items-center justify-center rounded-full border-2 border-divisoria disabled:text-texto-apoio";
  return (
    <div role="group" aria-label={label} className="flex shrink-0 items-center gap-3">
      <button type="button" className={button} aria-label={`Diminuir ${label}`} disabled={disabled || value <= min} onClick={() => onChange(value - 1)}>
        −
      </button>
      <output className="tipo-tela w-12 text-center">
        {value}
        {suffix}
      </output>
      <button type="button" className={button} aria-label={`Aumentar ${label}`} disabled={disabled || value >= max} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  );
}
