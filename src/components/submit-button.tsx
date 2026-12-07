"use client";

import { useFormStatus } from "react-dom";
import type { ComponentProps } from "react";
import { buttonClass, cx, type ButtonVariant } from "./ui";

/** Botão de submit que se desabilita enquanto a Server Action roda. */
export function SubmitButton({
  children,
  pendingText = "Enviando…",
  variant = "primary",
  className,
  ...props
}: ComponentProps<"button"> & { pendingText?: string; variant?: ButtonVariant }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || props.disabled}
      aria-busy={pending}
      className={cx(buttonClass(variant), className)}
      {...props}
    >
      {pending ? pendingText : children}
    </button>
  );
}
