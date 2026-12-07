import type { Metadata } from "next";
import { headers } from "next/headers";
import { TelaEntrada } from "@/components/telas-entrada";
import { ForgotPasswordForm } from "../password-forms";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default async function ForgotPasswordPage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <TelaEntrada titulo="Esqueci minha senha">
      <ForgotPasswordForm nonce={nonce} />
    </TelaEntrada>
  );
}
