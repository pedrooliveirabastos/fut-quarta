import { getGames, getPelada, getPresence } from "@/lib/jornada/data";
import { BeforeGame } from "./before-game";
import { Summary } from "./summary";

// Antes da primeira partida: presença e times. Depois: resumo do dia.
export default async function PeladaPage({ params, searchParams }: PageProps<"/dias/[id]">) {
  const { id } = await params;
  const { aba, p } = await searchParams;
  const [{ session, pelada }, games, presence] = await Promise.all([getPelada(id), getGames(id), getPresence(id)]);

  if (games.length === 0 && pelada.status === "open") {
    return <BeforeGame pelada={pelada} group={{ id: session.groupId, name: session.groupName }} presence={presence} isAdmin={session.isAdmin} />;
  }
  return (
    <Summary
      pelada={pelada}
      group={{ id: session.groupId, name: session.groupName }}
      games={games}
      presence={presence}
      tab={aba === "estatisticas" ? "estatisticas" : "partidas"}
      page={p}
      isAdmin={session.isAdmin}
      userId={session.userId}
    />
  );
}
