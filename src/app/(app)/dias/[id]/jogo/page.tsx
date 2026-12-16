import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getGames, getPelada, getPresence } from "@/lib/jornada/data";
import type { GoalkeeperMode } from "@/lib/validation/schemas";
import { renderId } from "@/lib/render-id";
import { LiveGame } from "./live-game";

export const metadata: Metadata = { title: "Ao vivo" };

export default async function LivePage({ params }: PageProps<"/dias/[id]/jogo">) {
  const { id } = await params;
  const [{ session, pelada }, games, presence, rid] = await Promise.all([getPelada(id), getGames(id), getPresence(id), renderId()]);
  const game = games.find((g) => !g.ended);
  if (!game) redirect(`/dias/${id}`);

  // eslint-disable-next-line react-hooks/purity -- a hora do servidor é o que sincroniza o cronômetro
  const serverNow = Date.now();
  return <LiveGame peladaId={id} game={game} presence={presence} serverNow={serverNow} isAdmin={session.isAdmin} renderId={rid} goalkeeperMode={pelada.goalkeeper_mode as GoalkeeperMode} />;
}
