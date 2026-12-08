import type { Metadata } from "next";
import { headers } from "next/headers";
import { requireUser } from "@/lib/auth/session";
import { Secao } from "@/components/ui";
import { Conteudo, Topo } from "@/components/topo-campo";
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
      <Topo titulo="Perfil">
        <p className="tipo-apoio mt-1 truncate">{session.email}</p>
      </Topo>
      <Conteudo>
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
