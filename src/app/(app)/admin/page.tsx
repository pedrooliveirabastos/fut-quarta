import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import { Card } from "@/components/ui";
import { CreateMatchForm } from "./create-match-form";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  await requireAdmin();
  return (
    <div className="flex flex-col gap-4">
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
