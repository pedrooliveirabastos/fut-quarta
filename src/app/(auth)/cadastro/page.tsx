import type { Metadata } from "next";
import { headers } from "next/headers";
import { TelaEntrada } from "@/components/telas-entrada";
import { SignUpForm } from "../auth-forms";

export const metadata: Metadata = { title: "Criar conta" };

export default async function SignUpPage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <TelaEntrada titulo="Criar conta">
      <SignUpForm nonce={nonce} />
    </TelaEntrada>
  );
}
