import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { Colete, teamName } from "@/components/colete";
import { cx } from "@/components/ui";
import { getGames, getPelada } from "@/lib/jornada/data";
import { nextMatchup } from "@/lib/jornada/rotation";
import { renderId } from "@/lib/render-id";
import { StartButton } from "../../start-button";
import { TieForm } from "./tie-form";

export const metadata: Metadata = { title: "Fim da partida" };

export default async function GameEndPage({ params }: PageProps<"/dias/[id]/fim/[gameId]">) {
  const { id, gameId } = await params;
  const [{ session, pelada }, games] = await Promise.all([getPelada(id), getGames(id)]);
  const game = games.find((g) => g.id === gameId);
  if (!game) notFound();
  if (!game.ended) redirect(`/dias/${id}/jogo`);

  const draw = game.scoreA === game.scoreB;
  const undecided = game.stays === null;
  const tieForm = undecided && session.isAdmin;
  const isLast = games.at(-1)?.id === game.id;
  const [a, b] = nextMatchup(pelada.team_count, games);
  const leaving = [game.teamA, game.teamB].filter((t) => t !== a && t !== b);
  const winner = game.scoreA > game.scoreB ? game.teamA : game.teamB;

  return (
    <div className="sobre-musgo flex min-h-dvh flex-col overflow-hidden bg-musgo text-branco">
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-6 px-tela pt-8 pb-8">
        <div>
          <p className="tipo-apoio">Fim da partida {game.number}</p>
          <h1 className="tipo-abertura">{draw ? "Empate" : `${teamName(winner)} venceu`}</h1>
        </div>

        {/* meio-campo atrás do círculo com o resultado */}
        <div className="relative flex justify-center">
          <div className="absolute top-1/2 -right-[50vw] -left-[50vw] h-[22px] -translate-y-1/2 bg-musgo-claro" />
          <p
            className={cx(
              "tipo-abertura relative flex size-52 items-center justify-center rounded-full",
              draw ? "bg-musgo-claro" : "bg-folha text-quase-preto",
            )}
          >
            {game.scoreA} x {game.scoreB}
          </p>
        </div>

        {tieForm ? (
          <TieForm gameId={game.id} teams={[game.teamA, game.teamB]} allowBothOut={pelada.team_count >= 4} defaultBothOut={pelada.tie_rule === "both_out"} sameStreak={pelada.tie_rule === "longest"} />
        ) : (
          <>
            {!undecided && isLast && pelada.status === "open" && (
              <div className="flex flex-col gap-2">
                <p className="tipo-apoio">Próxima partida</p>
                <p className="tipo-tela flex min-h-24 items-center justify-center gap-3 rounded-2xl bg-branco text-quase-preto">
                  <Colete team={a} />
                  {teamName(a)} x {teamName(b)}
                  <Colete team={b} />
                </p>
                <p className="tipo-apoio">
                  {leaving.length === 0
                    ? "Os mesmos times continuam."
                    : game.stays === 0
                      ? "Os dois times saem."
                      : `${draw ? (pelada.tie_rule === "longest" ? "Empate: sai quem está há mais tempo. " : "") : "Quem ganha fica. "}O ${teamName(leaving[0])} sai.`}
                </p>
              </div>
            )}
            <div className="mt-auto flex flex-col gap-3">
              {session.isAdmin && !undecided && pelada.status === "open" && <StartButton peladaId={id} label="Começar próxima" teamCount={pelada.team_count} suggested={[a, b]} mostrarConfronto={false} />}
              <Link href={`/dias/${id}`} className="tipo-botao flex min-h-botao items-center justify-center rounded-botao border-2 border-branco">
                Ver resumo do dia
              </Link>
            </div>
          </>
        )}
      </div>
      {!session.isAdmin && <AutoRefresh peladaId={id} renderId={await renderId()} />}
    </div>
  );
}
