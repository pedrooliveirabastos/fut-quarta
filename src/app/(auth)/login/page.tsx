import type { Metadata } from "next";
import { headers } from "next/headers";
import { Abertura } from "@/components/telas-entrada";
import { LoginForm } from "../auth-forms";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <Abertura titulo="Entrar">
      <LoginForm nonce={nonce} />
    </Abertura>
  );
}
