import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { formatDayMonth } from "@/lib/datetime";
import { getPelada, getPresence, votingIsOpen } from "@/lib/jornada/data";
import { VoteForm } from "./vote-form";

export const metadata: Metadata = { title: "Votar" };

export default async function VotePage({ params }: PageProps<"/peladas/[id]/votar">) {
  const { id } = await params;
  const { session, supabase, pelada } = await getPelada(id);
  const presence = await getPresence(id);
  const me = presence.find((p) => p.userId === session.userId);
  if (!me || !votingIsOpen(pelada)) redirect(`/peladas/${id}`);

  const { data: mine, error } = await supabase.from("votes").select("category, athlete_id").eq("pelada_id", id);
  if (error) throw new Error("Falha ao carregar a votação", { cause: error });

  return (
    <>
      <TopoPagina titulo="Votação" voltar={{ href: `/peladas/${id}`, label: "Pelada" }}>
        <p className="tipo-apoio">Pelada de {formatDayMonth(pelada.day)}</p>
      </TopoPagina>
      <Conteudo>
        <div className="pb-8">
          <VoteForm
            peladaId={id}
            options={presence
              .filter((p) => p.athleteId !== me.athleteId)
              .map((p) => ({ id: p.athleteId, name: p.name }))
              .sort((a, b) => a.name.localeCompare(b.name))}
            initial={Object.fromEntries(mine.map((v) => [v.category, v.athlete_id]))}
          />
        </div>
      </Conteudo>
    </>
  );
}
