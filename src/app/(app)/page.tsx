import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDayShort, today } from "@/lib/datetime";
import { votingIsOpen } from "@/lib/jornada/data";
import { Icone } from "@/components/icone";
import { buttonClass, cx } from "@/components/ui";
import { Lista } from "@/components/lista";
import { TopoPagina } from "@/components/topo-campo";

export default async function PeladasPage() {
  const session = await requireUser();
  const supabase = await createClient();

  const { data: peladas, error } = await supabase
    .from("peladas")
    .select("id, day, status, voting_closes_at, pelada_players(athlete_id), games(count)")
    .eq("group_id", session.groupId)
    .order("day", { ascending: false })
    .limit(60);
  if (error) throw new Error("Falha ao carregar as peladas", { cause: error });

  // Votação aberta em que eu joguei e ainda não votei.
  const voting = peladas.filter(votingIsOpen);
  let pendingVote: (typeof peladas)[number] | undefined;
  if (voting.length) {
    const [mine, votes] = await Promise.all([
      supabase.from("athletes").select("id").eq("group_id", session.groupId).eq("user_id", session.userId).maybeSingle(),
      supabase.from("votes").select("pelada_id").in("pelada_id", voting.map((p) => p.id)),
    ]);
    pendingVote = voting.find(
      (p) =>
        p.pelada_players.some((x) => x.athlete_id === mine.data?.id) && !votes.data?.some((v) => v.pelada_id === p.id),
    );
  }

  const hoje = today();
  const open = peladas.filter((p) => p.status === "open"); // mais recente primeiro
  // Destaque: a próxima aberta; sem nenhuma por vir, a aberta mais recente.
  const next = open.filter((p) => p.day >= hoje).at(-1);
  const featured = next ?? open[0];
  const later = peladas.filter((p) => p.day > hoje && p.id !== featured?.id).reverse();
  const previous = peladas.filter((p) => p.day <= hoje && p.id !== featured?.id);

  return (
    <>
      <TopoPagina titulo="Peladas" />

      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-6 px-tela pt-6">
        {pendingVote && (
          <Link href={`/peladas/${pendingVote.id}/votar`} className="flex min-h-20 items-center gap-4 rounded-2xl bg-folha px-5 py-3">
            <Icone nome="voto" tamanho={32} />
            <span className="tipo-texto font-semibold">
              Vote no MVP e no bagre
              <span className="tipo-apoio block font-medium">Pelada de {formatDayShort(pendingVote.day)}</span>
            </span>
          </Link>
        )}

        {featured && (
          <section>
            <h2 className="tipo-apoio mb-2 text-texto-apoio">{next ? "Próxima" : "Em aberto"}</h2>
            <Link
              href={`/peladas/${featured.id}`}
              className="flex min-h-24 items-center justify-between gap-4 rounded-2xl border-2 border-musgo px-5"
            >
              <span>
                <span className="tipo-tela block">{formatDayShort(featured.day)}</span>
                <span className="tipo-apoio text-texto-apoio">
                  {featured.games[0]?.count
                    ? matches(featured.games[0].count)
                    : `${featured.pelada_players.length} ${featured.pelada_players.length === 1 ? "confirmado" : "confirmados"}`}
                </span>
              </span>
              <svg viewBox="0 0 12 20" className="h-5 w-3 text-musgo" aria-hidden>
                <path d="M2 2L10 10L2 18" fill="none" stroke="currentColor" strokeWidth="3" />
              </svg>
            </Link>
          </section>
        )}

        {later.length > 0 && <PeladaList title="Depois" peladas={later} />}
        {previous.length > 0 && <PeladaList title="Anteriores" peladas={previous} />}

        {peladas.length === 0 && (
          <p className="tipo-texto text-texto-apoio">
            Nenhuma pelada ainda.{session.isAdmin && " Crie a primeira."}
          </p>
        )}

        {session.isAdmin && (
          <Link href="/peladas/nova" className={cx(buttonClass(pendingVote ? "ghost" : "primary"), "mt-auto w-full shrink-0")}>
            Nova pelada
          </Link>
        )}
      </div>
    </>
  );
}

const matches = (n: number) => `${n} ${n === 1 ? "partida" : "partidas"}`;

function PeladaList({ title, peladas }: { title: string; peladas: { id: string; day: string; games: { count: number }[] }[] }) {
  return (
    <section>
      <h2 className="tipo-apoio text-texto-apoio">{title}</h2>
      <Lista>
        {peladas.map((p) => (
          <li key={p.id}>
            <Link href={`/peladas/${p.id}`} className="tipo-texto flex min-h-16 items-center justify-between gap-3">
              <span className="font-semibold">{formatDayShort(p.day)}</span>
              <span className="text-texto-apoio">{matches(p.games[0]?.count ?? 0)}</span>
            </Link>
          </li>
        ))}
      </Lista>
    </section>
  );
}
