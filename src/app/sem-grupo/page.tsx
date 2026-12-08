import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAccount } from "@/lib/auth/session";
import { SubmitButton } from "@/components/submit-button";
import { TelaEntrada } from "@/components/telas-entrada";
import { signOutAction } from "../(auth)/actions";

export const metadata: Metadata = { title: "Fora do grupo" };

export default async function NoGroupPage() {
  const account = await getAccount();
  if (!account) redirect("/login");
  if (account.membership) redirect("/");

  return (
    <main className="flex min-h-dvh w-full flex-col pb-safe">
      <TelaEntrada titulo="Você não está no grupo">
        <p className="tipo-texto mb-6">Peça para um admin colocar você de volta.</p>
        <form action={signOutAction}>
          <SubmitButton className="w-full" pendingText="Saindo…">
            Sair
          </SubmitButton>
        </form>
      </TelaEntrada>
    </main>
  );
}
