"use client";

import { useEffect, useRef } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";

/**
 * Cloudflare Turnstile. Só aparece se NEXT_PUBLIC_TURNSTILE_SITE_KEY estiver
 * definida. O token vai no campo "cf-turnstile-response" do formulário e é
 * validado pelo próprio Supabase Auth (Attack Protection > Captcha).
 *
 * `resetKey`: passe o estado da action; a cada envio o token (uso único) é renovado.
 */
export function Captcha({ nonce, resetKey }: { nonce?: string; resetKey?: unknown }) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const ref = useRef<TurnstileInstance>(null);

  useEffect(() => {
    ref.current?.reset();
  }, [resetKey]);

  if (!siteKey) return null;
  return (
    <Turnstile
      ref={ref}
      siteKey={siteKey}
      options={{ theme: "light", language: "pt-BR", size: "flexible" }}
      scriptOptions={{ nonce }}
    />
  );
}
