import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui";
import { ResetPasswordForm } from "../password-forms";

export const metadata: Metadata = { title: "Nova senha" };

// O token do e-mail só é verificado (e consumido) quando o formulário é enviado.
// Assim, scanners de link do provedor de e-mail que abrem a URL não queimam o token.
export default async function ResetPasswordPage({ searchParams }: PageProps<"/redefinir-senha">) {
  const { token_hash } = await searchParams;
  const tokenHash = typeof token_hash === "string" ? token_hash : "";

  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold">Criar nova senha</h2>
      {tokenHash ? (
        <ResetPasswordForm tokenHash={tokenHash} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Link incompleto.{" "}
          <Link href="/esqueci-senha" className="font-semibold text-brand underline-offset-4 hover:underline">
            Peça um novo link
          </Link>
          .
        </p>
      )}
    </Card>
  );
}
