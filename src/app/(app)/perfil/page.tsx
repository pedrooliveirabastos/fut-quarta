import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { Secao } from "@/components/ui";
import { Icone } from "@/components/icone";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { SubmitButton } from "@/components/submit-button";
import { signOutAction } from "../../(auth)/actions";
import { ProfileForm } from "./profile-form";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Perfil" };

export default async function ProfilePage() {
  const session = await requireUser();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <>
      <TopoPagina titulo={session.displayName}>
        <p className="tipo-apoio">{session.isAdmin ? "Admin do grupo" : "Jogador"}</p>
        <p className="tipo-apoio max-w-full truncate">{session.email}</p>
      </TopoPagina>
      <Conteudo>
        {session.isAdmin && (
          <Link href="/jogadores" className="tipo-texto flex min-h-toque items-center gap-3 border-b border-divisoria pb-4 font-semibold">
            <span className="text-musgo">
              <Icone nome="lista" />
            </span>
            Jogadores
            <span className="tipo-apoio ml-auto font-medium text-texto-apoio">admin</span>
          </Link>
        )}
        <Secao titulo="Seu nome">
          <ProfileForm displayName={session.displayName} />
        </Secao>
        <Secao titulo="Trocar senha">
          <ChangePasswordForm nonce={nonce} />
        </Secao>
        <form action={signOutAction}>
          <SubmitButton variant="ghost" className="w-full" pendingText="Saindo…">
            Sair
          </SubmitButton>
        </form>
      </Conteudo>
    </>
  );
}
