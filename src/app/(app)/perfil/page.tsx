import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { Card } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { signOutAction } from "../../(auth)/actions";
import { ProfileForm } from "./profile-form";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Perfil" };

export default async function ProfilePage() {
  const session = await requireUser();
  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-tela pt-5">
      <h1 className="text-xl font-bold">Perfil</h1>
      <Card>
        <p className="mb-4 text-sm text-muted-foreground">{session.email}</p>
        <ProfileForm displayName={session.displayName} />
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold">Trocar senha</h2>
        <ChangePasswordForm />
      </Card>
      <form action={signOutAction}>
        <SubmitButton variant="ghost" className="w-full" pendingText="Saindo…">
          Sair
        </SubmitButton>
      </form>
    </div>
  );
}
