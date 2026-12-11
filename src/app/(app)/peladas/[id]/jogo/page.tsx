import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getGames, getPelada, getPresence } from "@/lib/jornada/data";
import { LiveGame } from "./live-game";

export const metadata: Metadata = { title: "Ao vivo" };

export default async function LivePage({ params }: PageProps<"/peladas/[id]/jogo">) {
  const { id } = await params;
  const { session } = await getPelada(id);
  const [games, presence] = await Promise.all([getGames(id), getPresence(id)]);
  const game = games.find((g) => !g.ended);
  if (!game) redirect(`/peladas/${id}`);

  // eslint-disable-next-line react-hooks/purity -- a hora do servidor é o que sincroniza o cronômetro
  const serverNow = Date.now();
  return <LiveGame peladaId={id} game={game} presence={presence} serverNow={serverNow} isAdmin={session.isAdmin} />;
}
