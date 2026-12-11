import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { Conteudo, TopoPagina } from "@/components/topo-campo";

export const metadata: Metadata = { title: "Estatísticas" };

export default async function StatsPage() {
  await requireUser();
  return (
    <>
      <TopoPagina titulo="Estatísticas" />
      <Conteudo>
        <p className="tipo-texto text-texto-apoio">O ranking aparece aqui quando as partidas começarem a ser registradas.</p>
      </Conteudo>
    </>
  );
}
