import type { Metadata } from "next";
import { headers } from "next/headers";
import { Card } from "@/components/ui";
import { ForgotPasswordForm } from "../password-forms";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default async function ForgotPasswordPage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold">Esqueci minha senha</h2>
      <ForgotPasswordForm nonce={nonce} />
    </Card>
  );
}
