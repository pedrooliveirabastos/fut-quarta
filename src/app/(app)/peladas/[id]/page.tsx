import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icone, type NomeIcone } from "@/components/icone";
import { Lista } from "@/components/lista";
import { TopoPagina } from "@/components/topo-campo";
import { buttonClass, cx } from "@/components/ui";
import { VerMais } from "@/components/ver-mais";
import { requirePelada } from "@/lib/auth/session";
import { formatDayShort, today } from "@/lib/datetime";
import { shownCount } from "@/lib/paginacao";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Pelada" };

/** Os dias de fut de uma pelada. */
export default async function PeladaPage({ params, searchParams }: PageProps<"/peladas/[id]">) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const session = await requirePelada(id);
  const shown = shownCount((await searchParams).n);
  const supabase = await createClient();

  const { data: days, error } = await supabase
    .from("peladas")
    .select("id, day, status, pelada_players(athlete_id), games(count)")
    .eq("group_id", session.groupId)
    .order("day", { ascending: false });
  if (error) throw new Error("Falha ao carregar os dias de fut", { cause: error });

  const hoje = today();
  const open = days.filter((d) => d.status === "open"); // mais recente primeiro
  // Destaque: o próximo aberto; sem nenhum por vir, o aberto mais recente.
  const next = open.filter((d) => d.day >= hoje).at(-1);
  const featured = next ?? open[0];
  const later = days.filter((d) => d.day > hoje && d.id !== featured?.id).reverse();
  const previous = days.filter((d) => d.day <= hoje && d.id !== featured?.id);

  return (
    <>
      <TopoPagina titulo={session.groupName} voltar={{ href: "/", label: "Peladas" }} />

      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-6 px-tela pt-6 pb-8">
        {featured && (
          <section>
            <h2 className="tipo-apoio mb-2 text-texto-apoio">{next ? "Próximo" : "Em aberto"}</h2>
            <Link
              href={`/dias/${featured.id}`}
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

        {later.length > 0 && <DayList title="Depois" days={later} />}
        {previous.length > 0 && <DayList title="Anteriores" days={previous.slice(0, shown)} />}
        {previous.length > shown && <VerMais href={`/peladas/${session.groupId}?n=${shown + 10}`} />}

        {days.length === 0 && (
          <p className="tipo-texto text-texto-apoio">
            Nenhum dia de fut ainda.{session.isAdmin && " Crie o primeiro."}
          </p>
        )}

        {session.isAdmin && (
          <>
            <ul className="divide-y divide-divisoria border-b border-divisoria">
              <AdminRow href={`/peladas/${session.groupId}/jogadores`} label="Jogadores" icon="lista" />
              <AdminRow href={`/peladas/${session.groupId}/regras`} label="Regras do fut" icon="ajustes" />
            </ul>
            <Link href={`/peladas/${session.groupId}/novo-dia`} className={cx(buttonClass("primary"), "mt-auto w-full shrink-0")}>
              Novo dia de fut
            </Link>
          </>
        )}
      </div>
    </>
  );
}

const matches = (n: number) => `${n} ${n === 1 ? "partida" : "partidas"}`;

function DayList({ title, days }: { title: string; days: { id: string; day: string; games: { count: number }[] }[] }) {
  return (
    <section>
      <h2 className="tipo-apoio text-texto-apoio">{title}</h2>
      <Lista>
        {days.map((d) => (
          <li key={d.id}>
            <Link href={`/dias/${d.id}`} className="tipo-texto flex min-h-16 items-center justify-between gap-3">
              <span className="font-semibold">{formatDayShort(d.day)}</span>
              <span className="text-texto-apoio">{matches(d.games[0]?.count ?? 0)}</span>
            </Link>
          </li>
        ))}
      </Lista>
    </section>
  );
}

function AdminRow({ href, label, icon }: { href: string; label: string; icon: NomeIcone }) {
  return (
    <li>
      <Link href={href} className="tipo-texto flex min-h-16 items-center gap-3">
        <span className="text-musgo">
          <Icone nome={icon} />
        </span>
        {label}
        <span className="ml-auto rounded-lg bg-divisoria px-3 py-1 text-xs">admin</span>
      </Link>
    </li>
  );
}
