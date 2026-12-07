import type { ComponentProps, ReactNode } from "react";

// Componentes de UI sem estado: funcionam em Server e Client Components.
// (O botão de submit, que usa hook, está em submit-button.tsx.)

export function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export type ButtonVariant = "primary" | "ghost" | "danger";

export function buttonClass(variant: ButtonVariant = "primary") {
  return cx(
    "inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold transition",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
    "disabled:cursor-not-allowed disabled:opacity-60",
    variant === "primary" && "bg-brand text-brand-foreground hover:brightness-110 active:brightness-95",
    variant === "ghost" && "border border-border bg-transparent hover:bg-muted",
    variant === "danger" && "bg-red-600 text-white hover:bg-red-500",
  );
}

export function Field({
  label,
  name,
  errors,
  hint,
  ...props
}: ComponentProps<"input"> & { label: string; name: string; errors?: string[]; hint?: ReactNode }) {
  const errorId = `${name}-error`;
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      <input
        name={name}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={errors?.length ? errorId : undefined}
        className={cx(
          "min-h-11 rounded-xl border bg-surface px-3 text-base outline-none transition",
          "focus:border-brand focus:ring-2 focus:ring-brand/30",
          errors?.length ? "border-red-500" : "border-border",
        )}
        {...props}
      />
      {hint && !errors?.length && <span className="text-xs text-muted-foreground">{hint}</span>}
      {errors?.length ? (
        <span id={errorId} className="text-xs text-red-500">
          {errors[0]}
        </span>
      ) : null}
    </label>
  );
}

export function FormMessage({ ok, message }: { ok?: boolean; message?: string }) {
  if (!message) return null;
  return (
    <p
      role={ok ? "status" : "alert"}
      className={cx(
        "rounded-xl px-3 py-2 text-sm",
        ok ? "bg-brand/15 text-brand" : "bg-red-500/10 text-red-500",
      )}
    >
      {message}
    </p>
  );
}

export function Card({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cx("rounded-2xl border border-border bg-surface p-4 shadow-sm", className)}
      {...props}
    />
  );
}
