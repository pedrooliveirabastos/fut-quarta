import type { Metadata } from "next";
import { headers } from "next/headers";
import { Card } from "@/components/ui";
import { SignUpForm } from "../auth-forms";

export const metadata: Metadata = { title: "Criar conta" };

export default async function SignUpPage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold">Criar conta</h2>
      <SignUpForm nonce={nonce} />
    </Card>
  );
}
