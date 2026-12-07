import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatMatchDate } from "@/lib/datetime";
import { buttonClass, cx } from "@/components/ui";
import { LinhaLista, Lista } from "@/components/lista";
import { MeioCampo } from "@/components/topo-campo";
import { StatusBadge } from "@/components/status-badge";

export default async function MatchesPage() {
  const session = await requireUser();
  const supabase = await createClient();

  const { data: matches } = await supabase
    .from("matches")
    .select("id, played_at, location, status, match_players(count)")
    .eq("group_id", session.groupId)
    .order("played_at", { ascending: false })
    .limit(30);

  // Destaque do topo: a próxima partida aberta; se nenhuma estiver por vir, a aberta mais recente.
  const open = (matches ?? []).filter((m) => m.status === "open"); // mais recente primeiro
  const now = new Date();
  const upcoming = open.filter((m) => new Date(m.played_at) >= now).at(-1);
  const featured = upcoming ?? open[0];
  const others = (matches ?? []).filter((m) => m.id !== featured?.id);
  const players = featured?.match_players[0]?.count ?? 0;

  return (
    <>
      {featured ? (
        <Link href={`/partidas/${featured.id}`} className="block">
          <div className="overflow-hidden bg-musgo text-branco">
            <div className="mx-auto w-full max-w-[480px] px-tela pt-2 pb-4 text-center">
              <h1 className="tipo-tela">{upcoming ? "Próxima partida" : "Partida aberta"}</h1>
              <p className="tipo-texto mt-1 font-semibold first-letter:uppercase">{formatMatchDate(featured.played_at)}</p>
              <p className="tipo-apoio truncate">{featured.location ?? "Local a definir"}</p>
            </div>
            <MeioCampo numero={players} legenda={players === 1 ? "jogador" : "jogadores"} />
          </div>
          <div className="mx-auto w-full max-w-[480px] px-tela pt-5">
            <span className={cx(buttonClass("primary"), "w-full")}>Ver partida</span>
          </div>
        </Link>
      ) : (
        <div className="overflow-hidden bg-musgo text-branco">
          <div className="mx-auto w-full max-w-[480px] px-tela pt-2 pb-6">
            <h1 className="tipo-tela">Partidas</h1>
          </div>
          <MeioCampo />
        </div>
      )}

      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-3 px-tela pt-3">
        {session.isAdmin && (
          // um botão principal por tela: com destaque no topo, este vira secundário
          <Link href="/admin" className={buttonClass(featured ? "ghost" : "primary")}>
            Nova partida
          </Link>
        )}

        {!matches?.length ? (
          <p className="tipo-texto py-4 text-center text-texto-apoio">Nenhuma partida cadastrada ainda.</p>
        ) : (
          others.length > 0 && (
            <section>
              {featured && <h2 className="tipo-tela mt-4">Outras partidas</h2>}
              <Lista>
                {others.map((m) => (
                  <li key={m.id}>
                    <Link href={`/partidas/${m.id}`} className="block">
                      <LinhaLista
                        titulo={formatMatchDate(m.played_at)}
                        apoio={`${m.location ?? "Local a definir"} · ${m.match_players[0]?.count ?? 0} jogadores`}
                        estado={<StatusBadge status={m.status} />}
                      />
                    </Link>
                  </li>
                ))}
              </Lista>
            </section>
          )
        )}
      </div>
    </>
  );
}
