import type { Funcao, Summary } from "@/lib/jornada/estatisticas";
import { winRate } from "@/lib/jornada/periods";
import { FuncaoToggle } from "./funcao-toggle";
import { Icone, type NomeIcone } from "./icone";
import { cx } from "./ui";

const AWARDS: { key: keyof Summary["awards"]; label: string; icon: NomeIcone }[] = [
  { key: "mvp", label: "MVP", icon: "mvp" },
  { key: "artilheiro", label: "Artilheiro", icon: "artilheiro" },
  { key: "garcom", label: "Garçom", icon: "garcom" },
  { key: "bagre", label: "Bagre", icon: "bagre" },
];

const RESULTS = {
  V: { label: "Vitória", className: "bg-musgo text-branco" },
  E: { label: "Empate", className: "bg-divisoria" },
  D: { label: "Derrota", className: "border-2 border-quase-preto" },
};

/** Números de um jogador no recorte escolhido. Quem já foi goleiro vê a troca Linha / Goleiro. */
export function ResumoAtleta({ summary: s, funcao, hrefFuncao }: { summary: Summary; funcao: Funcao; hrefFuncao: (funcao: Funcao) => string }) {
  const frequency = winRate(s.days, s.eligibleDays);
  const role = funcao === "goleiro" ? s.goalkeeper : s.field;
  const cards: { icon: NomeIcone; label: string; value: string | number }[] = [
    { icon: "jogos", label: "Partidas", value: role.games },
    { icon: "vitoria", label: "Vitórias", value: role.wins },
    { icon: "empate", label: "Empates", value: role.draws },
    { icon: "derrota", label: "Derrotas", value: role.losses },
    { icon: "gol", label: "Gols", value: role.goals },
    { icon: "assistencia", label: "Assist.", value: role.assists },
    ...(funcao === "goleiro"
      ? [
          { icon: "muralha" as const, label: "Sem sofrer gol", value: role.cleanSheets },
          { icon: "penalti" as const, label: "Pênaltis pegos", value: role.penaltySaves },
        ]
      : []),
  ];

  return (
    <>
      {s.everGoalkeeper && <FuncaoToggle funcao={funcao} href={hrefFuncao} />}
      <section aria-label="Frequência" className="flex items-center gap-4 rounded-2xl border-2 border-musgo px-4 py-3">
        <span className="text-musgo">
          <Icone nome="assiduo" tamanho={32} />
        </span>
        <span className="tipo-texto min-w-0 flex-1 font-semibold">
          Frequência
          <span className="tipo-apoio block font-medium text-texto-apoio">
            {s.days} de {s.eligibleDays} {s.eligibleDays === 1 ? "dia de fut" : "dias de fut"}
          </span>
        </span>
        <span className="tipo-time">{frequency}%</span>
      </section>
      <ul className="grid grid-cols-3 gap-2">
        {cards.map((c) => (
          <li key={c.label} className="flex flex-col gap-2 rounded-2xl border-2 border-divisoria p-3">
            <span className="text-musgo">
              <Icone nome={c.icon} />
            </span>
            <span className="tipo-time">{c.value}</span>
            <span className="tipo-apoio text-texto-apoio">{c.label}</span>
          </li>
        ))}
      </ul>
      <p className="tipo-texto">
        Aproveitamento: <span className="font-semibold">{winRate(role.wins, role.games)}%</span> de vitórias {funcao === "goleiro" ? "nas partidas de goleiro" : "nas partidas na linha"}.
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <h2 className="tipo-texto font-semibold">Prêmios</h2>
        {AWARDS.every((a) => !s.awards[a.key]) && <span className="tipo-apoio text-texto-apoio">Nenhum neste período.</span>}
        {AWARDS.filter((a) => s.awards[a.key]).map((a) => (
          <span key={a.key} className="tipo-texto flex items-center gap-2">
            <span className="text-musgo">
              <Icone nome={a.icon} />
            </span>
            {a.label} x{s.awards[a.key]}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 pb-8">
        <h2 className="tipo-texto mr-2 font-semibold">Últimos</h2>
        {role.results.length === 0 && <span className="tipo-apoio text-texto-apoio">Nenhuma partida.</span>}
        {role.results.map((r, i) => (
          <span key={i} className={cx("tipo-botao flex size-9 items-center justify-center rounded-full", RESULTS[r].className)}>
            <span aria-hidden>{r}</span>
            <span className="sr-only">{RESULTS[r].label}</span>
          </span>
        ))}
      </div>
    </>
  );
}
