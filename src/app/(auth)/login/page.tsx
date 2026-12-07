import type { Metadata } from "next";
import { headers } from "next/headers";
import { Card } from "@/components/ui";
import { LoginForm } from "../auth-forms";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold">Entrar</h2>
      <LoginForm nonce={nonce} />
    </Card>
  );
}
