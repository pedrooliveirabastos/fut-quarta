import { z } from "zod";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "E-mail inválido" }).max(254));

// Mesmas regras configuradas no Supabase Auth (mín. 8, letras e números).
const password = z
  .string()
  .min(8, "A senha precisa ter pelo menos 8 caracteres")
  .max(72, "A senha pode ter no máximo 72 caracteres")
  .regex(/[A-Za-z]/, "A senha precisa ter pelo menos uma letra")
  .regex(/\d/, "A senha precisa ter pelo menos um número");

export const displayNameSchema = z
  .string()
  .trim()
  .overwrite((v) => v.replace(/ {2,}/g, " "))
  .min(2, "O nome precisa ter pelo menos 2 caracteres")
  .max(40, "O nome pode ter no máximo 40 caracteres")
  .regex(/^[\p{L}\p{N} .'-]+$/u, "Use apenas letras, números, espaço, ponto, apóstrofo ou hífen");

const captchaToken = z.string().max(4096).optional();

export const signUpSchema = z.object({
  displayName: displayNameSchema,
  email,
  password,
  captchaToken,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Informe a senha atual").max(72),
    newPassword: password,
    confirmPassword: z.string(),
    captchaToken: z.string().max(4096).optional(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    error: "As senhas não conferem",
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    path: ["newPassword"],
    error: "A nova senha precisa ser diferente da atual",
  });

export const forgotPasswordSchema = z.object({
  email,
  captchaToken,
});

export const resetPasswordSchema = z
  .object({
    tokenHash: z.string().regex(/^[A-Za-z0-9_-]{10,200}$/, "Link inválido"),
    newPassword: password,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    error: "As senhas não conferem",
  });

export const signInSchema = z.object({
  // nome ou e-mail: com "@" é e-mail
  identifier: z.string().trim().min(1, "Informe seu nome ou e-mail").max(254),
  password: z.string().min(1, "Informe a senha").max(72),
  captchaToken,
});

// "2026-12-09T20:30" vindo de <input type="datetime-local">
const localDateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Data/hora inválida");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres`)
    .transform((v) => (v === "" ? null : v));

export const createMatchSchema = z.object({
  playedAt: localDateTime,
  location: optionalText(120),
  notes: optionalText(500),
});

export const uuidSchema = z.uuid();

const statNumber = z.coerce
  .number({ error: "Número inválido" })
  .int("Use número inteiro")
  .min(0, "Mínimo 0")
  .max(50, "Máximo 50");

export const playerStatsSchema = z.object({
  matchId: z.uuid(),
  goals: statNumber,
  assists: statNumber,
});

export const roleSchema = z.enum(["admin", "player"]);
