import { formatDayMonth } from "../datetime";

export type Aviso = {
  pelada_id: string;
  day: string;
  kind: string;
  voted_mvp: boolean;
  voted_bagre: boolean;
  games: number;
  goals: number;
  assists: number;
  wins: number;
};

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** "2 gols, 1 assistência e 3 vitórias"; sem nenhum dos três, o número de partidas. */
function resumo({ games, goals, assists, wins }: Aviso) {
  const partes = [
    goals && plural(goals, "gol", "gols"),
    assists && plural(assists, "assistência", "assistências"),
    wins && plural(wins, "vitória", "vitórias"),
  ].filter(Boolean) as string[];
  if (!partes.length) return games ? plural(games, "partida", "partidas") : null;
  const ultima = partes.pop()!;
  return partes.length ? `${partes.join(", ")} e ${ultima}` : ultima;
}

/** Aviso de que o jogador está na lista do dia. */
export function mensagemDiaComecou(aviso: { pelada_id: string; day: string }) {
  return {
    title: "Tem fut, você está na lista",
    body: `Fut de ${formatDayMonth(aviso.day)}. Toque para ver o dia.`,
    url: `/dias/${aviso.pelada_id}`,
  };
}

/** Texto e destino da notificação. */
export function mensagem(aviso: Aviso) {
  const dia = formatDayMonth(aviso.day);
  if (aviso.kind === "votacao_acabando") {
    const falta = aviso.voted_mvp ? "no bagre" : aviso.voted_bagre ? "no MVP" : "no MVP e no bagre";
    return {
      title: "A votação está acabando",
      body: `Menos de 2 horas para votar ${falta} do fut de ${dia}.`,
      url: `/dias/${aviso.pelada_id}/votar`,
    };
  }
  const meu = resumo(aviso);
  return {
    title: "Vote no MVP e no bagre",
    body: meu ? `Fut de ${dia}: você teve ${meu}.` : `A votação do fut de ${dia} começou.`,
    url: `/dias/${aviso.pelada_id}`,
  };
}
