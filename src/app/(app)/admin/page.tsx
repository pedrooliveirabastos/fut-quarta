import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import { Secao } from "@/components/ui";
import { Conteudo, Topo } from "@/components/topo-campo";
import { CreateMatchForm } from "./create-match-form";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  await requireAdmin();
  return (
    <>
      <Topo titulo="Admin" />
      <Conteudo>
        <Secao titulo="Nova partida">
          <CreateMatchForm />
        </Secao>
        <p className="tipo-apoio text-texto-apoio">
          Depois de criar, escale os jogadores na página da partida. Para promover alguém a admin, vá em
          Jogadores.
        </p>
      </Conteudo>
    </>
  );
}
