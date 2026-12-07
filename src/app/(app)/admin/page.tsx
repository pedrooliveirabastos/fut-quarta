import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import { Card } from "@/components/ui";
import { CreateMatchForm } from "./create-match-form";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  await requireAdmin();
  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-tela pt-5">
      <h1 className="text-xl font-bold">Admin</h1>
      <Card>
        <h2 className="mb-3 font-semibold">Cadastrar dia de futebol</h2>
        <CreateMatchForm />
      </Card>
      <p className="text-sm text-muted-foreground">
        Depois de criar, escale os jogadores na página da partida. Para promover alguém a admin, vá em
        Jogadores.
      </p>
    </div>
  );
}
