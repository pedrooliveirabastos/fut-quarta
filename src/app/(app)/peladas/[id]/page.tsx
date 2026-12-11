import { getGames, getPelada, getPresence } from "@/lib/jornada/data";
import { BeforeGame } from "./before-game";
import { Summary } from "./summary";

// Antes da primeira partida: presença e times. Depois: resumo do dia.
export default async function PeladaPage({ params, searchParams }: PageProps<"/peladas/[id]">) {
  const { id } = await params;
  const { aba } = await searchParams;
  const { session, pelada } = await getPelada(id);
  const [games, presence] = await Promise.all([getGames(id), getPresence(id)]);

  if (games.length === 0 && pelada.status === "open") {
    return <BeforeGame peladaId={id} day={pelada.day} teamCount={pelada.team_count} presence={presence} isAdmin={session.isAdmin} />;
  }
  return (
    <Summary
      pelada={pelada}
      games={games}
      presence={presence}
      tab={aba === "estatisticas" ? "estatisticas" : "partidas"}
      isAdmin={session.isAdmin}
      userId={session.userId}
    />
  );
}
