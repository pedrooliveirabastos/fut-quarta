import type { ComponentProps, ReactNode } from "react";
import { Icone } from "./icone";

// Componentes de UI sem estado: funcionam em Server e Client Components.
// (O botão de submit, que usa hook, está em submit-button.tsx.)

export function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export const campoClass = "min-h-toque rounded-xl border bg-branco px-3 text-base";

/**
 * primary: folha, um por tela. ghost: secundário (branco com borda musgo).
 * compact: ação pequena dentro de uma linha de lista.
 */
export type ButtonVariant = "primary" | "ghost" | "compact";

export function buttonClass(variant: ButtonVariant = "primary") {
  return cx(
    "inline-flex items-center justify-center text-center",
    "disabled:cursor-not-allowed disabled:border-divisoria disabled:bg-divisoria disabled:text-texto-apoio",
    variant === "compact"
      ? "min-h-toque tipo-apoio rounded-botao px-4 font-semibold"
      : "tipo-botao min-h-botao rounded-botao px-6",
    variant === "primary" && "bg-folha text-quase-preto",
    variant !== "primary" && "border-2 border-musgo bg-branco text-quase-preto",
  );
}

export function Field({
  label,
  name,
  errors,
  hint,
  ...props
}: ComponentProps<"input"> & { label: ReactNode; name: string; errors?: string[]; hint?: ReactNode }) {
  const id = props.id ?? `field-${name}`;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = errors?.length ? errorId : hint ? hintId : undefined;
  return (
    <div className="tipo-apoio flex flex-col gap-1.5">
      <label htmlFor={id} className="flex items-center gap-2 font-medium">
        {label}
      </label>
      <input
        id={id}
        name={name}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={describedBy}
        className={cx(campoClass, errors?.length ? "border-2 border-quase-preto" : "border-texto-apoio")}
        {...props}
      />
      {hint && !errors?.length && (
        <span id={hintId} className="text-xs text-texto-apoio">
          {hint}
        </span>
      )}
      {errors?.length ? (
        <span id={errorId} className="tipo-apoio font-semibold">
          {errors[0]}
        </span>
      ) : null}
    </div>
  );
}

export function FormMessage({ ok, message }: { ok?: boolean; message?: string }) {
  if (!message) return null;
  return (
    <p role={ok ? "status" : "alert"} className="tipo-apoio flex items-center gap-2 font-semibold">
      {ok && (
        <span className="text-musgo">
          <Icone nome="vai" tamanho={20} />
        </span>
      )}
      {message}
    </p>
  );
}

/** Bloco de uma tela: título opcional; blocos seguidos são separados por divisória. */
export function Secao({ titulo, className, children, ...props }: ComponentProps<"section"> & { titulo?: string }) {
  return (
    <section className={cx("border-b border-divisoria pb-6 last:border-b-0", className)} {...props}>
      {titulo && <h2 className="tipo-tela mb-3">{titulo}</h2>}
      {children}
    </section>
  );
}
