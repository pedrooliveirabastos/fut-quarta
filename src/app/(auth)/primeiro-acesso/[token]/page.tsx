import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { TelaEntrada } from "@/components/telas-entrada";
import { buttonClass } from "@/components/ui";
import { inviteInfo } from "@/lib/supabase/admin";
import { ActivateForm } from "../../auth-forms";

export const metadata: Metadata = { title: "Primeiro acesso", robots: { index: false } };

// O link só é consumido quando o formulário é enviado: quem só abre a página (ou um
// scanner de mensagens) não gasta o link.
export default async function ActivatePage({ params }: PageProps<"/primeiro-acesso/[token]">) {
  const { token } = await params;
  const info = /^[0-9a-f]{64}$/.test(token) ? await inviteInfo(token) : null;
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  if (!info) {
    return (
      <TelaEntrada titulo="Primeiro acesso">
        <div className="flex flex-col gap-6">
          <p className="tipo-texto">
            {info === undefined
              ? "Não deu para abrir o link agora. Tente de novo em instantes."
              : "Esse link não vale mais: ele já foi usado ou venceu. Peça um novo ao admin da sua pelada."}
          </p>
          <Link href="/login" className={`${buttonClass("ghost")} w-full`}>
            Voltar para entrar
          </Link>
        </div>
      </TelaEntrada>
    );
  }

  return (
    <TelaEntrada titulo="Primeiro acesso">
      <ActivateForm token={token} nickname={info.nickname} displayName={info.displayName} nonce={nonce} />
    </TelaEntrada>
  );
}
