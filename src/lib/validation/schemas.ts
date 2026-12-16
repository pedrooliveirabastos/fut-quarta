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

// Apelido = username: letras (com acento) e números, sem espaço nem símbolo.
// A mesma regra está no banco (profiles_nickname_valido).
export const NICKNAME_CHARS = "0-9A-Za-zÀ-ÖØ-öø-ÿ";
export const nicknameSchema = z
  .string()
  .trim()
  .min(2, "O apelido precisa ter pelo menos 2 caracteres")
  .max(40, "O apelido pode ter no máximo 40 caracteres")
  .regex(new RegExp(`^[${NICKNAME_CHARS}]+$`), "O apelido só aceita letras e números, sem espaço");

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

export const activatePlayerSchema = z
  .object({
    token: z.string().regex(/^[0-9a-f]{64}$/, "Link inválido"),
    email,
    password,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    error: "As senhas não conferem",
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
  // nome, apelido ou e-mail: com "@" é e-mail
  identifier: z.string().trim().min(1, "Informe seu nome, apelido ou e-mail").max(254),
  password: z.string().min(1, "Informe a senha").max(72),
  captchaToken,
});

export const uuidSchema = z.uuid();

export const newPeladaSchema = z.object({
  day: z.iso.date("Escolha uma data").refine((d) => d >= "2020-01-01" && d <= "2100-12-31", "Escolha uma data válida"),
});

export const groupNameSchema = z
  .string()
  .trim()
  .overwrite((v) => v.replace(/ {2,}/g, " "))
  .min(2, "O nome precisa ter pelo menos 2 caracteres")
  .max(60, "O nome pode ter no máximo 60 caracteres");

export const roleSchema = z.enum(["admin", "player"]);

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^([0-9 ()+-]{8,20})?$/, "Use só números, espaço, parênteses, + ou hífen (8 a 20)");

export const tieRuleSchema = z.enum(["choose", "both_out", "longest"]);
export type TieRule = z.infer<typeof tieRuleSchema>;

export const goalkeeperModeSchema = z.enum(["fixed", "team"]);
export type GoalkeeperMode = z.infer<typeof goalkeeperModeSchema>;

export const rulesSchema = z.object({
  durationMin: z.number().int().min(1).max(60),
  /** Vazio = a primeira partida dura o mesmo que as demais. */
  firstDurationMin: z.number().int().min(1).max(60).nullable(),
  goalLimit: z.number().int().min(1).max(20),
  firstGoalLimit: z.number().int().min(1).max(20),
  tieRule: tieRuleSchema,
  goalkeeperMode: goalkeeperModeSchema,
});
