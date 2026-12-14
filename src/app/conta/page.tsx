import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAccount } from "@/lib/auth/session";
import { SubmitButton } from "@/components/submit-button";
import { TelaEntrada } from "@/components/telas-entrada";
import { signOutAction } from "../(auth)/actions";

export const metadata: Metadata = { title: "Conta indisponível" };

export default async function NoAccountPage() {
  const account = await getAccount();
  if (!account) redirect("/login");
  if (account.profile) redirect("/");

  return (
    <main className="flex min-h-dvh w-full flex-col pb-safe">
      <TelaEntrada titulo="Conta indisponível">
        <p className="tipo-texto mb-6">Essa conta foi removida. Saia e entre com outra.</p>
        <form action={signOutAction}>
          <SubmitButton className="w-full" pendingText="Saindo…">
            Sair
          </SubmitButton>
        </form>
      </TelaEntrada>
    </main>
  );
}
