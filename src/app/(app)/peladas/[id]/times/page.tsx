import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/ui";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { getPelada, getPresence } from "@/lib/jornada/data";
import { TeamBuilder } from "../team-builder";

export const metadata: Metadata = { title: "Editar times" };

/** Mudar os times com a pelada em andamento: vale das próximas partidas em diante. */
export default async function TeamsPage({ params }: PageProps<"/peladas/[id]/times">) {
  const { id } = await params;
  const [{ session, pelada }, presence] = await Promise.all([getPelada(id), getPresence(id)]);
  if (!session.isAdmin || pelada.status !== "open") redirect(`/peladas/${id}`);

  return (
    <>
      <TopoPagina titulo="Editar times" voltar={{ href: `/peladas/${id}`, label: "Pelada" }} />
      <Conteudo>
        <p className="tipo-apoio text-texto-apoio">A mudança vale das próximas partidas em diante. O que já foi jogado não muda.</p>
        <Link href={`/peladas/${id}/presenca`} className="tipo-texto flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4">
          Chegou mais gente? Editar lista
        </Link>
        <TeamBuilder peladaId={id} teamCount={pelada.team_count} presence={presence} />
        <Link href={`/peladas/${id}`} className={`${buttonClass("primary")} mb-8 w-full`}>
          Pronto
        </Link>
      </Conteudo>
    </>
  );
}
