import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { Card } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { signOutAction } from "../../(auth)/actions";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Perfil" };

export default async function ProfilePage() {
  const session = await requireUser();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">Perfil</h1>
      <Card>
        <p className="mb-4 text-sm text-muted-foreground">{session.email}</p>
        <ProfileForm displayName={session.displayName} />
      </Card>
      <form action={signOutAction}>
        <SubmitButton variant="ghost" className="w-full" pendingText="Saindo…">
          Sair
        </SubmitButton>
      </form>
    </div>
  );
}
