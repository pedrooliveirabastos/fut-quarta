"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AutoRefresh } from "@/components/auto-refresh";
import { Chip } from "@/components/chip";
import { Colete, teamName } from "@/components/colete";
import { Icone } from "@/components/icone";
import { TopoPagina, Voltar } from "@/components/topo-campo";
import { buttonClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import type { Game, Present } from "@/lib/jornada/data";
import type { GoalkeeperMode } from "@/lib/validation/schemas";
import { elapsedAt, formatClock, formatRemaining } from "@/lib/jornada/clock";
import {
  addGameMinuteAction,
  addGoalAction,
  addGoalkeeperAction,
  deleteEventAction,
  endGameAction,
  penaltySaveAction,
  substituteAction,
  swapSidesAction,
  toggleTimerAction,
} from "../actions";
import { GoalForm } from "../goal-form";
import { JogadoresDoTime } from "../jogadores-do-time";

type Panel = { type: "campo" } | { type: "gol"; team: number; atMs: number } | { type: "trocar" } | { type: "goleiro"; team: number } | { type: "time"; team: number };

// três botões lado a lado: sem o respiro lateral e com letra que encolhe em tela estreita
const sheetButton =
  "font-titulo min-h-botao min-w-0 rounded-botao border-2 border-musgo bg-branco px-1 text-[length:min(18px,4.2vw)] disabled:border-divisoria disabled:bg-divisoria disabled:text-texto-apoio";

export function LiveGame({
  peladaId,
  game,
  presence,
  serverNow,
  isAdmin,
  renderId,
  goalkeeperMode,
}: {
  peladaId: string;
  game: Game;
  presence: Present[];
  serverNow: number;
  isAdmin: boolean;
  renderId?: string;
  goalkeeperMode: GoalkeeperMode;
}) {
  const [panel, setPanel] = useState<Panel>({ type: "campo" });
  const [dismissed, setDismissed] = useState("");
  const [ending, setEnding] = useState(false);
  const { run, pending, error } = useAction();
  // O tempo NÃO fica em estado aqui: só o círculo do relógio redesenha a cada tique.
  const elapsedNow = useGameClock(game, serverNow);
  const timeUp = useTimeUp(game, elapsedNow);
  const running = game.runningSince !== null;
  // a partida nasce parada: só conta depois que o admin toca em "Iniciar partida"
  const notStarted = !running && game.elapsedMs === 0;
  const limitMs = game.durationS * 1000;
  const remainingNow = useCallback(() => Math.max(0, limitMs - elapsedNow()), [limitMs, elapsedNow]);

  const onField = game.players.filter((p) => !p.isOut);
  const name = (id: string | null) => game.players.find((p) => p.athleteId === id)?.name ?? "";
  const back = () => setPanel({ type: "campo" });

  const winner = [game.teamA, game.teamB].find((t) => (t === game.teamA ? game.scoreA : game.scoreB) >= game.goalLimit);
  const reason = winner
    ? `${teamName(winner)} chegou a ${game.goalLimit} ${game.goalLimit === 1 ? "gol" : "gols"}.`
    : timeUp
      ? "O tempo acabou."
      : "";
  // o limite entra na chave: depois de um "+1 min", o aviso volta quando o tempo acabar de novo
  const alertKey = reason ? `${reason}${game.scoreA}-${game.scoreB}-${game.durationS}` : "";
  const showAlert = isAdmin && (ending || (alertKey !== "" && alertKey !== dismissed));

  if (panel.type === "gol") {
    return (
      <>
        <TopoPagina titulo={`Gol do ${teamName(panel.team)}`}>
          <p className="tipo-apoio">
            Partida {game.number}, {formatClock(panel.atMs)}
          </p>
        </TopoPagina>
        <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-tela pt-6 pb-8">
          <GoalForm
            team={panel.team}
            players={onField.filter((p) => p.team === panel.team).map((p) => ({ id: p.athleteId, name: p.name }))}
            others={presence.filter((p) => !game.players.some((g) => g.athleteId === p.athleteId)).map((p) => ({ id: p.athleteId, name: p.name }))}
            pending={pending}
            error={error}
            onCancel={back}
            onConfirm={(scorerId, assistId) =>
              run(() => addGoalAction({ gameId: game.id, team: panel.team, scorerId, assistId, atMs: panel.atMs }), back)
            }
          />
        </div>
      </>
    );
  }

  const bench = presence.filter((p) => !onField.some((f) => f.athleteId === p.athleteId));

  if (panel.type === "trocar") {
    return <Substitution game={game} bench={bench} pending={pending} error={error} onCancel={back} onConfirm={(o, i) => run(() => substituteAction(game.id, o, i), back)} />;
  }

  if (panel.type === "time") {
    return (
      <>
        <TopoPagina titulo={`Jogadores do ${teamName(panel.team)}`}>
          <p className="tipo-apoio">
            Partida {game.number}, {teamName(game.teamA)} x {teamName(game.teamB)}
          </p>
        </TopoPagina>
        <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-6 px-tela pt-6 pb-8">
          <JogadoresDoTime peladaId={peladaId} game={game} presence={presence} team={panel.team} isAdmin={isAdmin} onSubstitute={() => setPanel({ type: "trocar" })} />
          <button type="button" className="tipo-texto mt-auto min-h-toque underline underline-offset-4" onClick={back}>
            Voltar ao jogo
          </button>
        </div>
      </>
    );
  }

  if (panel.type === "goleiro") {
    const keeper = onField.find((p) => p.team === panel.team && p.isGoalkeeper);
    // goleiros primeiro
    // modo fixo: o goleiro do outro gol também pode vir para cá, e os dois trocam de lado
    const otherKeeper = goalkeeperMode === "fixed" && keeper ? onField.find((p) => p.isGoalkeeper && p.team !== panel.team) : undefined;
    const options = [
      ...(otherKeeper ? [{ athleteId: otherKeeper.athleteId, name: `${otherKeeper.name} (troca de gol)`, isGoalkeeper: true }] : []),
      ...[...bench].sort((a, b) => Number(b.isGoalkeeper) - Number(a.isGoalkeeper)),
    ];
    return (
      <>
        <TopoPagina titulo={`Gol do ${teamName(panel.team)}`}>
          <p className="tipo-apoio">{keeper ? `Goleiro: ${keeper.name}` : "Sem goleiro"}</p>
        </TopoPagina>
        <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-6 px-tela pt-6 pb-8">
          {keeper && (
            <button
              type="button"
              disabled={pending}
              className={cx(buttonClass("primary"), "w-full gap-2")}
              onClick={() => run(() => penaltySaveAction(game.id, panel.team, keeper.athleteId, elapsedNow()), back)}
            >
              <Icone nome="penalti" />
              Pênalti defendido
            </button>
          )}
          <section>
            <h2 className="tipo-tela mb-3">{keeper ? "Trocar goleiro" : "Quem vai para o gol?"}</h2>
            <div className="flex flex-wrap gap-2">
              {options.map((p) => (
                <Chip
                  key={p.athleteId}
                  disabled={pending}
                  onClick={() =>
                    run(
                      () => (keeper ? substituteAction(game.id, keeper.athleteId, p.athleteId) : addGoalkeeperAction(game.id, panel.team, p.athleteId)),
                      back,
                    )
                  }
                >
                  {p.name}
                </Chip>
              ))}
              {options.length === 0 && <p className="tipo-apoio text-texto-apoio">Ninguém disponível fora de campo.</p>}
            </div>
          </section>
          <FormMessage message={error} />
          <button type="button" className="tipo-texto mt-auto min-h-toque underline underline-offset-4" onClick={back}>
            Voltar ao jogo
          </button>
        </div>
      </>
    );
  }

  const last = game.events.at(-1);
  const lastText = !last
    ? ""
    : last.kind === "own_goal"
      ? `Gol contra para o ${teamName(last.team)}`
      : last.kind === "penalty_save"
        ? `${name(last.athleteId)} defendeu o pênalti`
        : `Gol de ${name(last.athleteId)}${last.assistId ? `, assist. de ${name(last.assistId)}` : ""}`;

  const half = (team: number, score: number, top: boolean) => {
    const keeper = onField.find((p) => p.team === team && p.isGoalkeeper);
    const title = (
      <div className="flex min-h-toque flex-wrap items-center justify-center gap-x-3 text-center">
        <h2 className="tipo-texto font-semibold">
          {/* o time abre a lista de quem joga por ele (todos veem; o admin ajusta) */}
          <button type="button" className="flex min-h-toque items-center gap-2" aria-label={`Ver os jogadores do ${teamName(team)}`} onClick={() => setPanel({ type: "time", team })}>
            <Colete team={team} />
            {teamName(team)}
            <span className="tipo-apoio font-normal underline underline-offset-4">jogadores</span>
          </button>
        </h2>
        {isAdmin ? (
          <button type="button" className="tipo-apoio min-h-toque underline underline-offset-4" onClick={() => setPanel({ type: "goleiro", team })}>
            {keeper ? `Goleiro: ${keeper.name}` : "Escolher goleiro"}
          </button>
        ) : (
          keeper && <p className="tipo-apoio">Goleiro: {keeper.name}</p>
        )}
      </div>
    );
    const goal = isAdmin && (
      <button
        type="button"
        aria-label={`Gol do ${teamName(team)}`}
        className="tipo-botao min-h-14 w-40 rounded-botao bg-branco text-quase-preto"
        onClick={() => setPanel({ type: "gol", team, atMs: elapsedNow() })}
      >
        + Gol
      </button>
    );
    const number = (
      <p className="tipo-placar" aria-label={`Placar do ${teamName(team)}`}>
        {score}
      </p>
    );
    // espelhado: o botão fica sempre perto do centro
    return (
      <div className={cx("flex flex-1 flex-col items-center gap-1 border-[10px] border-musgo-claro px-2", top ? "justify-end border-b-[5px] pt-1 pb-17" : "justify-start border-t-[5px] pt-17 pb-1")}>
        {top ? [<div key="t">{title}</div>, <div key="n">{number}</div>, <div key="g">{goal}</div>] : [<div key="g">{goal}</div>, <div key="n">{number}</div>, <div key="t">{title}</div>]}
      </div>
    );
  };

  return (
    <div className="sobre-musgo flex min-h-dvh flex-col bg-musgo text-branco">
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col pt-safe">
        <div className="flex items-center justify-between px-tela py-2">
          <Voltar href={`/dias/${peladaId}`} label="Dia" />
          <h1 className="tipo-texto font-semibold">Partida {game.number}</h1>
        </div>

        <div className="relative flex flex-1 flex-col px-5">
          {half(game.teamA, game.scoreA, true)}
          {half(game.teamB, game.scoreB, false)}
          <div
            role="timer"
            aria-label={running ? "Jogo rolando" : "Jogo parado"}
            className={cx(
              "tipo-time absolute top-1/2 left-1/2 flex size-32 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full",
              running ? "bg-folha text-quase-preto" : "bg-musgo-claro text-branco",
            )}
          >
            <Cronometro remainingNow={remainingNow} />
            {!running && <span className="tipo-apoio font-sans">{notStarted ? "pronta" : "parado"}</span>}
          </div>
        </div>

        <div className="mt-2 flex flex-col gap-2 rounded-t-3xl bg-branco px-tela pt-3 pb-4 text-quase-preto">
          <FormMessage message={error} />
          {showAlert ? (
            <>
              <p role="alert" className="tipo-texto font-semibold">
                {reason || "Encerrar a partida agora?"}
              </p>
              <button type="button" disabled={pending} className={cx(buttonClass("primary"), "w-full")} onClick={() => run(() => endGameAction(peladaId, game.id))}>
                {pending ? "Encerrando…" : "Encerrar partida"}
              </button>
              {timeUp && !winner && (
                <button type="button" disabled={pending} className={cx(buttonClass("ghost"), "w-full")} onClick={() => run(() => addGameMinuteAction(game.id))}>
                  Mais 1 minuto
                </button>
              )}
              <button
                type="button"
                className={cx(buttonClass("ghost"), "w-full")}
                onClick={() => {
                  setEnding(false);
                  setDismissed(alertKey);
                }}
              >
                Continuar jogando
              </button>
            </>
          ) : (
            <>
              <div className="flex min-h-toque items-center justify-between gap-3">
                <p className="tipo-apoio flex items-center gap-2">
                  {last && (
                    <span className="text-musgo">
                      <Icone nome={last.kind === "penalty_save" ? "penalti" : "gol"} />
                    </span>
                  )}
                  {last ? lastText : "Nenhum lance ainda."}
                </p>
                {last && isAdmin && (
                  <button type="button" disabled={pending} className="tipo-texto min-h-toque font-semibold text-musgo underline underline-offset-4" onClick={() => run(() => deleteEventAction(last.id))}>
                    Desfazer
                  </button>
                )}
              </div>
              {isAdmin && game.events.length > 0 && (
                <Link href={`/dias/${peladaId}/partidas/${game.id}`} className="tipo-texto flex min-h-toque items-center font-semibold text-musgo underline underline-offset-4">
                  Corrigir lances
                </Link>
              )}
              {isAdmin && (
                <>
                  {notStarted ? (
                    <button type="button" disabled={pending} className={cx(buttonClass("primary"), "w-full")} onClick={() => run(() => toggleTimerAction(game.id))}>
                      Iniciar partida
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" disabled={pending} className={sheetButton} onClick={() => run(() => toggleTimerAction(game.id))}>
                        {running ? "Pausar" : "Retomar"}
                      </button>
                      <button type="button" disabled={pending} className={sheetButton} onClick={() => run(() => addGameMinuteAction(game.id))}>
                        +1 min
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2">
                    <button type="button" className={sheetButton} onClick={() => setPanel({ type: "trocar" })}>
                      Substituir
                    </button>
                    <button type="button" disabled={pending} className={sheetButton} onClick={() => run(() => swapSidesAction(game.id))}>
                      Trocar lados
                    </button>
                    <button type="button" className={sheetButton} onClick={() => setEnding(true)}>
                      Encerrar
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
      <AutoRefresh peladaId={peladaId} renderId={renderId} seconds={isAdmin ? 20 : 5} />
    </div>
  );
}

/**
 * Tempo de jogo pelo relógio do servidor: segue certo com o celular bloqueado.
 * Devolve uma função, lida na hora (relógio, clique no gol, pênalti defendido).
 */
function useGameClock(game: Game, serverNow: number) {
  // diferença entre o relógio do aparelho e o do servidor; até medir, vale a hora do servidor
  const [skew, setSkew] = useState<number | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setSkew(serverNow - Date.now()), 0);
    return () => clearTimeout(id);
  }, [serverNow]);

  return useCallback(
    () => elapsedAt(game, skew === null ? serverNow : Date.now() + skew),
    [game, serverNow, skew],
  );
}

/** Vira true quando o tempo da partida acaba, com um único timer (sem tique). */
function useTimeUp(game: Game, elapsedNow: () => number) {
  const limit = game.durationS * 1000;
  const [timeUp, setTimeUp] = useState(() => elapsedNow() >= limit);
  const running = game.runningSince !== null;

  useEffect(() => {
    const left = limit - elapsedNow();
    const now = setTimeout(() => setTimeUp(left <= 0), 0);
    // rolando e ainda com tempo: um timer para a hora em que acaba
    const later = running && left > 0 ? setTimeout(() => setTimeUp(true), left) : undefined;
    return () => {
      clearTimeout(now);
      clearTimeout(later);
    };
  }, [elapsedNow, limit, running]);

  return timeUp;
}

/** Só este pedaço redesenha a cada tique, e só quando o texto muda. Mostra o tempo que falta. */
function Cronometro({ remainingNow }: { remainingNow: () => number }) {
  const [text, setText] = useState(() => formatRemaining(remainingNow()));
  useEffect(() => {
    const tick = () => setText(formatRemaining(remainingNow()));
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 500);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [remainingNow]);
  return text;
}

function Substitution({
  game,
  bench,
  pending,
  error,
  onConfirm,
  onCancel,
}: {
  game: Game;
  bench: Present[];
  pending: boolean;
  error?: string;
  onConfirm: (outId: string, inId: string) => void;
  onCancel: () => void;
}) {
  const [out, setOut] = useState<string>();
  const [into, setInto] = useState<string>();

  return (
    <>
      <TopoPagina titulo="Substituição">
        <p className="tipo-apoio">Vale só nesta partida. Os dois ganham o jogo e o resultado.</p>
      </TopoPagina>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-6 px-tela pt-6 pb-8">
        <section>
          <h2 className="tipo-tela mb-3">Quem sai?</h2>
          {[game.teamA, game.teamB].map((t) => (
            <div key={t} className="mb-3">
              <h3 className="tipo-apoio mb-2 flex items-center gap-2 font-semibold">
                <Colete team={t} />
                {teamName(t)}
              </h3>
              <div className="flex flex-wrap gap-2" role="group" aria-label={`Sai do ${teamName(t)}`}>
                {game.players
                  .filter((p) => !p.isOut && p.team === t && !p.isGoalkeeper)
                  .map((p) => (
                    <Chip key={p.athleteId} selected={out === p.athleteId} onClick={() => setOut(p.athleteId)}>
                      {p.name}
                    </Chip>
                  ))}
              </div>
            </div>
          ))}
        </section>
        <section>
          <h2 className="tipo-tela mb-3">Quem entra?</h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quem entra">
            {bench.map((p) => (
              <Chip key={p.athleteId} selected={into === p.athleteId} onClick={() => setInto(p.athleteId)}>
                {p.name}
              </Chip>
            ))}
            {bench.length === 0 && <p className="tipo-apoio text-texto-apoio">Ninguém disponível fora de campo.</p>}
          </div>
        </section>
        <div className="mt-auto flex flex-col items-center gap-3">
          <FormMessage message={error} />
          <button type="button" disabled={pending || !out || !into} className={cx(buttonClass("primary"), "w-full")} onClick={() => onConfirm(out!, into!)}>
            Confirmar troca
          </button>
          <button type="button" className="tipo-texto min-h-toque underline underline-offset-4" onClick={onCancel}>
            Cancelar
          </button>
        </div>
      </div>
    </>
  );
}
