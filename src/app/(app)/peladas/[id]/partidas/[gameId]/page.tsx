import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { teamName } from "@/components/colete";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { getGames, getPelada } from "@/lib/jornada/data";
import { EditGame } from "./edit-game";

export const metadata: Metadata = { title: "Corrigir partida" };

export default async function EditGamePage({ params }: PageProps<"/peladas/[id]/partidas/[gameId]">) {
  const { id, gameId } = await params;
  const [{ session }, games] = await Promise.all([getPelada(id), getGames(id)]);
  if (!session.isAdmin) redirect(`/peladas/${id}`);
  const game = games.find((g) => g.id === gameId);
  if (!game) notFound();

  return (
    <>
      <TopoPagina titulo={`Partida ${game.number}`} voltar={{ href: `/peladas/${id}`, label: "Pelada" }}>
        <p className="tipo-tela">
          {teamName(game.teamA)} {game.scoreA} x {game.scoreB} {teamName(game.teamB)}
        </p>
      </TopoPagina>
      <Conteudo>
        <div className="flex flex-col pb-8">
          <EditGame peladaId={id} game={game} />
        </div>
      </Conteudo>
    </>
  );
}
