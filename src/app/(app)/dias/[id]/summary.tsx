import Link from "next/link";
import { AthleteCard } from "@/components/athlete-card";
import { Avatar } from "@/components/avatar";
import { AutoRefresh } from "@/components/auto-refresh";
import { renderId } from "@/lib/render-id";
import { teamName } from "@/components/colete";
import { ConfirmButton } from "@/components/confirm-button";
import { Icone, type NomeIcone } from "@/components/icone";
import { Lista } from "@/components/lista";
import { PaginacaoRodape } from "@/components/paginacao-rodape";
import { Conteudo, Topo } from "@/components/topo-campo";
import { buttonClass, cx } from "@/components/ui";
import { formatDateTime, formatDayMonth } from "@/lib/datetime";
import { votingIsOpen, type Game, type Present } from "@/lib/jornada/data";
import { winRate } from "@/lib/jornada/periods";
import { nextMatchup } from "@/lib/jornada/rotation";
import { PAGE_SIZE, pageNumber } from "@/lib/paginacao";
import { createClient } from "@/lib/supabase/server";
import { closePeladaAction, closeVotingAction, deletePeladaAction, reopenPeladaAction } from "./actions";
import { ProgressoVotacao } from "./progresso-votacao";
import { StartButton } from "./start-button";

const AWARDS: { key: string; label: string; icon: NomeIcone }[] = [
  { key: "mvp", label: "MVP", icon: "mvp" },
  { key: "bagre", label: "Bagre", icon: "bagre" },
  { key: "artilheiro", label: "Artilheiro", icon: "artilheiro" },
  { key: "garcom", label: "Garçom", icon: "garcom" },
];

/** Tela "Resumo do dia". */
export async function Summary({
  pelada,
  group,
  games,
  presence,
  tab,
  page: pageParam,
  isAdmin,
  userId,
}: {
  pelada: { id: string; day: string; team_count: number; status: string; voting_closes_at: string | null; group_id: string };
  group: { id: string; name: string };
  games: Game[];
  presence: Present[];
  tab: "partidas" | "estatisticas";
  /** página pedida no endereço (?p=) */
  page?: unknown;
  isAdmin: boolean;
  userId: string;
}) {
  const supabase = await createClient();
  const open = pelada.status === "open";
  const voting = votingIsOpen(pelada);
  const live = games.some((g) => !g.ended);
  const iPlayed = presence.some((p) => p.userId === userId);
  const base = `/dias/${pelada.id}`;

  const [stats, awards, myVotes, progress] = await Promise.all([
    supabase.rpc("athlete_stats", { p_group_id: pelada.group_id, p_pelada_id: pelada.id }),
    open ? null : supabase.rpc("awards", { p_group_id: pelada.group_id, p_pelada_id: pelada.id }),
    // cada um lê só o próprio voto; o voto é único, então ter voto = já votou
    voting && iPlayed ? supabase.from("votes").select("category").eq("pelada_id", pelada.id) : null,
    // o admin vê só quantos votaram, nunca quem votou em quem
    voting && isAdmin ? supabase.rpc("voting_progress", { p_pelada_id: pelada.id }) : null,
  ]);
  if (stats.error || awards?.error || myVotes?.error || progress?.error) {
    throw new Error("Falha ao carregar o resumo", { cause: stats.error ?? awards?.error ?? myVotes?.error ?? progress?.error });
  }
  const alreadyVoted = (myVotes?.data?.length ?? 0) > 0;
  const voteProgress = progress?.data?.[0];
  const names = new Map(presence.map((p) => [p.athleteId, p.name]));
  for (const s of stats.data) names.set(s.athlete_id, s.name);

  // ranking do dia: o mesmo critério da tela, em páginas
  const ranking = [...stats.data].sort((a, b) => b.goals - a.goals || b.assists - a.assists || b.wins - a.wins || a.name.localeCompare(b.name));
  const page = pageNumber(pageParam, ranking.length, PAGE_SIZE);
  const offset = (page - 1) * PAGE_SIZE;
  // fotos só de quem aparece na página (e tem conta): uma leitura, sem consulta por jogador
  const pageRows = ranking.slice(offset, offset + PAGE_SIZE);
  const pageUsers = pageRows.map((s) => s.user_id).filter((u): u is string => u !== null);
  const photos = pageUsers.length ? await supabase.from("profiles").select("id, avatar_v").in("id", pageUsers) : null;
  if (photos?.error) throw new Error("Falha ao carregar as fotos", { cause: photos.error });
  const photoOf = new Map((photos?.data ?? []).map((p) => [p.id, p.avatar_v]));
  const hrefPage = (n: number) => `${base}?aba=estatisticas${n > 1 ? `&p=${n}` : ""}`;

  const tabClass = (active: boolean) =>
    cx("tipo-texto flex min-h-14 flex-1 items-center justify-center border-b-[3px] font-semibold", active ? "border-musgo" : "border-divisoria text-texto-apoio");

  return (
    <>
      <Topo
        titulo={`Fut de ${formatDayMonth(pelada.day)}`}
        voltar={{ href: `/peladas/${group.id}`, label: group.name }}
        numero={games.length}
        legenda={games.length === 1 ? "partida" : "partidas"}
      />
      <nav aria-label="Resumo" className="mx-auto flex w-full max-w-[480px]">
        <Link href={base} aria-current={tab === "partidas" ? "page" : undefined} className={tabClass(tab === "partidas")}>
          Partidas
        </Link>
        <Link href={`${base}?aba=estatisticas`} aria-current={tab === "estatisticas" ? "page" : undefined} className={tabClass(tab === "estatisticas")}>
          Estatísticas do dia
        </Link>
      </nav>

      <Conteudo>
        {voting && (
          <section className="flex flex-col gap-3">
            {iPlayed && alreadyVoted ? (
              <p className="tipo-texto flex items-center gap-2 font-semibold">
                <span className="text-musgo">
                  <Icone nome="vai" />
                </span>
                Você já votou
              </p>
            ) : iPlayed ? (
              <Link href={`${base}/votar`} className={cx(buttonClass("primary"), "w-full gap-2")}>
                <Icone nome="voto" />
                Votar no MVP e no bagre
              </Link>
            ) : (
              <p className="tipo-texto font-semibold">Votação de MVP e bagre aberta para quem jogou.</p>
            )}
            {voteProgress && <ProgressoVotacao key={`${voteProgress.voted}/${voteProgress.total}`} peladaId={pelada.id} inicial={voteProgress} />}
            <p className="tipo-apoio text-texto-apoio">Fecha em {formatDateTime(pelada.voting_closes_at!)}.</p>
          </section>
        )}

        {!open && (awards?.data?.length ?? 0) > 0 && (
          <section aria-label="Prêmios">
            <h2 className="tipo-tela mb-2">Prêmios do dia</h2>
            <ul className="divide-y divide-divisoria">
              {AWARDS.map((a) => {
                const winners = awards!.data!.filter((w) => w.award === a.key).map((w) => names.get(w.athlete_id) ?? "");
                return winners.length ? (
                  <li key={a.key} className="tipo-texto flex min-h-14 items-center gap-3 py-2">
                    <span className="text-musgo">
                      <Icone nome={a.icon} tamanho={32} />
                    </span>
                    {a.label}
                    <span className="ml-auto text-right font-semibold">{winners.join(" e ")}</span>
                  </li>
                ) : null;
              })}
            </ul>
          </section>
        )}

        {tab === "partidas" ? (
          games.length === 0 ? (
            <p className="tipo-texto text-texto-apoio">Nenhuma partida registrada.</p>
          ) : (
            <Lista>
              {games.map((g) => (
                <li key={g.id} className="tipo-texto grid min-h-16 grid-cols-[1.5rem_1fr_auto_1fr_4rem] items-center gap-2">
                  <span className="text-texto-apoio">{g.number}</span>
                  <span className="text-right">{teamName(g.teamA)}</span>
                  <span className="tipo-botao px-1">
                    {g.scoreA} x {g.scoreB}
                  </span>
                  <span>{teamName(g.teamB)}</span>
                  <span className="text-right">
                    {!g.ended ? (
                      <Link href={`${base}/jogo`} className="inline-flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4">
                        ao vivo
                      </Link>
                    ) : (
                      isAdmin && (
                        <Link
                          href={`${base}/partidas/${g.id}`}
                          aria-label={`Editar partida ${g.number}`}
                          className="inline-flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4"
                        >
                          Editar
                        </Link>
                      )
                    )}
                  </span>
                </li>
              ))}
            </Lista>
          )
        ) : stats.data.length === 0 ? (
          <p className="tipo-texto text-texto-apoio">As estatísticas aparecem quando a primeira partida terminar.</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {ranking
              .slice(offset, offset + PAGE_SIZE)
              .map((s, i) => (
                <li key={s.athlete_id}>
                  <AthleteCard
                    position={offset + i + 1}
                    name={s.name}
                    detail={
                      s.field_games
                        ? `${s.games} ${s.games === 1 ? "partida" : "partidas"}, ${winRate(s.wins, s.field_games)}%, ${s.assists} assist.`
                        : `goleiro, ${s.gk_wins}V ${s.gk_draws}E ${s.gk_losses}D, ${s.clean_sheets} sem sofrer gol, ${s.penalty_saves} pênaltis`
                    }
                    icon="gol"
                    iconLabel="Gols"
                    value={s.goals}
                    avatar={<Avatar userId={s.user_id} version={s.user_id ? photoOf.get(s.user_id) : null} name={s.name} />}
                  />
                </li>
              ))}
          </ol>
        )}

        <div className="flex flex-col gap-3 pb-8">
          {open && (
            <>
              {live ? (
                <Link href={`${base}/jogo`} className={cx(buttonClass("primary"), "w-full")}>
                  {isAdmin ? "Voltar ao jogo" : "Acompanhar ao vivo"}
                </Link>
              ) : (
                isAdmin && <StartButton peladaId={pelada.id} label="Próxima partida" teamCount={pelada.team_count} suggested={nextMatchup(pelada.team_count, games)} />
              )}
              {isAdmin && (
                <>
                  <Link href={`${base}/times`} className={cx(buttonClass("ghost"), "w-full")}>
                    Editar times
                  </Link>
                  {!live && (
                    <ConfirmButton
                      label="Encerrar o dia"
                      warning="Encerrar o dia abre a votação de MVP e bagre por 24 horas."
                      confirmLabel="Encerrar e abrir votação"
                      action={closePeladaAction.bind(null, pelada.id)}
                    />
                  )}
                </>
              )}
              {!isAdmin && <AutoRefresh peladaId={pelada.id} renderId={await renderId()} seconds={15} />}
            </>
          )}
          {!open && isAdmin && (
            <>
              {voting && (
                <ConfirmButton
                  label="Encerrar votação"
                  warning="Quem ainda não votou não poderá mais votar."
                  confirmLabel="Encerrar e mostrar resultado"
                  action={closeVotingAction.bind(null, pelada.id)}
                />
              )}
              <ConfirmButton
                label="Reabrir o dia"
                warning="A votação fecha até o dia ser encerrado de novo."
                confirmLabel="Reabrir"
                action={reopenPeladaAction.bind(null, pelada.id)}
              />
              <ConfirmButton
                label="Excluir dia"
                warning="Apaga as partidas, os gols e os votos deste dia."
                confirmLabel="Excluir tudo"
                action={deletePeladaAction.bind(null, pelada.id)}
              />
            </>
          )}
        </div>
      </Conteudo>
      {tab === "estatisticas" && ranking.length > 0 && (
        <PaginacaoRodape total={ranking.length} page={page} size={PAGE_SIZE} href={hrefPage} singular="jogador" plural="jogadores" />
      )}
    </>
  );
}
