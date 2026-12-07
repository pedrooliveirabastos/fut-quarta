import type { z } from "zod";

/** Estado padrão retornado por Server Actions usadas com useActionState. */
export type ActionState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Valores devolvidos ao form após erro (o React 19 reseta o form ao enviar). Nunca inclua senhas. */
  values?: Record<string, string>;
};

/** Extrai campos de texto do FormData para reexibir após erro. */
export function pickValues(formData: FormData, keys: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of keys) {
    const v = formData.get(k);
    if (typeof v === "string") out[k] = v.slice(0, 500);
  }
  return out;
}

export const initialActionState: ActionState = {};

export function fromZodError(error: z.ZodError): ActionState {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return { ok: false, fieldErrors };
}
