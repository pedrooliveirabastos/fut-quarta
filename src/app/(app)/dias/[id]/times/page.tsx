import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/ui";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { getPelada, getPresence } from "@/lib/jornada/data";
import type { GoalkeeperMode } from "@/lib/validation/schemas";
import { GoalkeeperSection } from "../goalkeeper-section";
import { TeamBuilder } from "../team-builder";
import { TierSection } from "../tier-section";

export const metadata: Metadata = { title: "Editar times" };

/** Mudar os times com o dia em andamento: vale das próximas partidas em diante. */
export default async function TeamsPage({ params }: PageProps<"/dias/[id]/times">) {
  const { id } = await params;
  const [{ session, pelada }, presence] = await Promise.all([getPelada(id), getPresence(id)]);
  if (!session.isAdmin || pelada.status !== "open") redirect(`/dias/${id}`);

  return (
    <>
      <TopoPagina titulo="Editar times" voltar={{ href: `/dias/${id}`, label: "Dia" }} />
      <Conteudo>
        <p className="tipo-apoio text-texto-apoio">A mudança vale das próximas partidas em diante. O que já foi jogado não muda.</p>
        <Link href={`/dias/${id}/presenca`} className="tipo-texto flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4">
          Chegou mais gente? Editar lista
        </Link>
        {pelada.goalkeeper_mode === "fixed" && <GoalkeeperSection peladaId={id} presence={presence} />}
        <TierSection peladaId={id} presence={presence} />
        <TeamBuilder peladaId={id} day={pelada.day} teamCount={pelada.team_count} presence={presence} goalkeeperMode={pelada.goalkeeper_mode as GoalkeeperMode} />
        <Link href={`/dias/${id}`} className={`${buttonClass("primary")} mb-8 w-full`}>
          Pronto
        </Link>
      </Conteudo>
    </>
  );
}
