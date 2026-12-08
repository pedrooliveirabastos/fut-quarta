import type { Metadata } from "next";
import Link from "next/link";
import { TelaEntrada } from "@/components/telas-entrada";
import { ResetPasswordForm } from "../password-forms";

export const metadata: Metadata = { title: "Nova senha" };

// O token do e-mail só é verificado (e consumido) quando o formulário é enviado.
// Assim, scanners de link do provedor de e-mail que abrem a URL não queimam o token.
export default async function ResetPasswordPage({ searchParams }: PageProps<"/redefinir-senha">) {
  const { token_hash } = await searchParams;
  const tokenHash = typeof token_hash === "string" ? token_hash : "";

  return (
    <TelaEntrada titulo="Criar nova senha">
      {tokenHash ? (
        <ResetPasswordForm tokenHash={tokenHash} />
      ) : (
        <p className="tipo-apoio text-texto-apoio">
          Link incompleto.{" "}
          <Link href="/esqueci-senha" className="font-semibold text-musgo underline underline-offset-4">
            Peça um novo link
          </Link>
          .
        </p>
      )}
    </TelaEntrada>
  );
}
