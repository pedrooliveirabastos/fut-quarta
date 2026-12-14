"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, addMonths, formatDayLong, formatMonth, monthDays } from "@/lib/datetime";
import { cx } from "./ui";

const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MIN = "2020-01-01";
const MAX = "2100-12-31";

const clamp = (day: string) => (day < MIN ? MIN : day > MAX ? MAX : day);

/**
 * Calendário do app para escolher um dia ("AAAA-MM-DD"). Dias em `taken` já
 * têm fut: aparecem marcados e não dá para escolher. Setas, PageUp e PageDown
 * andam pelo teclado.
 */
export function Calendario({
  value,
  today,
  taken,
  onChange,
}: {
  value: string;
  today: string;
  taken: string[];
  onChange: (day: string) => void;
}) {
  const [focused, setFocused] = useState(value);
  const grid = useRef<HTMLDivElement>(null);
  const month = focused.slice(0, 7);
  const used = new Set(taken);

  // o foco começa no dia escolhido e acompanha as setas
  const move = useRef(true);
  useEffect(() => {
    if (!move.current) return;
    move.current = false;
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${focused}"]`)?.focus();
  }, [focused]);

  function onKeyDown(event: React.KeyboardEvent) {
    const steps: Record<string, () => string> = {
      ArrowLeft: () => addDays(focused, -1),
      ArrowRight: () => addDays(focused, 1),
      ArrowUp: () => addDays(focused, -7),
      ArrowDown: () => addDays(focused, 7),
      PageUp: () => addMonths(focused, -1),
      PageDown: () => addMonths(focused, 1),
    };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    move.current = true;
    setFocused(clamp(step()));
  }

  const arrow = (delta: number, label: string, path: string) => (
    <button
      type="button"
      aria-label={label}
      disabled={delta < 0 ? month <= MIN.slice(0, 7) : month >= MAX.slice(0, 7)}
      onClick={() => setFocused(clamp(addMonths(focused, delta)))}
      className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-musgo text-musgo disabled:border-divisoria disabled:text-texto-apoio"
    >
      <svg viewBox="0 0 12 20" className="h-4 w-2.5" aria-hidden>
        <path d={path} fill="none" stroke="currentColor" strokeWidth="3" />
      </svg>
    </button>
  );

  return (
    <div role="group" aria-label="Calendário" className="rounded-2xl border-2 border-musgo p-2">
      <div className="flex items-center justify-between gap-2">
        {arrow(-1, "Mês anterior", "M10 2L2 10L10 18")}
        <p className="tipo-botao text-center" aria-live="polite">
          {formatMonth(month)}
        </p>
        {arrow(1, "Próximo mês", "M2 2L10 10L2 18")}
      </div>

      <div ref={grid} onKeyDown={onKeyDown} className="mt-2 grid grid-cols-7 justify-items-center gap-y-1">
        {WEEKDAYS.map((name) => (
          <abbr key={name} title={name} className="tipo-apoio flex h-8 items-center text-texto-apoio no-underline">
            {name[0]}
          </abbr>
        ))}
        {monthDays(month).map((day, i) =>
          day === null ? (
            <span key={`vazio-${i}`} />
          ) : (
            <button
              key={day}
              type="button"
              data-day={day}
              tabIndex={day === focused ? 0 : -1}
              aria-pressed={day === value}
              aria-current={day === today ? "date" : undefined}
              // aria-disabled em vez de disabled: o teclado ainda passa pelo dia ocupado
              aria-disabled={used.has(day) || undefined}
              aria-label={`${formatDayLong(day)}${used.has(day) ? ", já tem fut" : ""}`}
              onClick={() => !used.has(day) && onChange(day)}
              className={cx(
                "tipo-texto relative flex aspect-square w-full max-w-11 items-center justify-center rounded-full border-2",
                day === value
                  ? "border-musgo bg-musgo font-semibold text-branco"
                  : used.has(day)
                    ? "cursor-not-allowed border-divisoria bg-divisoria text-texto-apoio"
                    : day === today
                      ? "border-musgo font-semibold"
                      : "border-transparent",
              )}
            >
              {Number(day.slice(8))}
            </button>
          ),
        )}
      </div>

      {taken.length > 0 && (
        <p className="tipo-apoio mt-2 flex items-center justify-center gap-2 text-texto-apoio">
          <span className="size-3 rounded-full bg-divisoria" aria-hidden />
          já tem fut
        </p>
      )}
    </div>
  );
}
