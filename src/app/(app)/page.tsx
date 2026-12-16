import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePelada, requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDayShort, today } from "@/lib/datetime";
import { PAGE_SIZE } from "@/lib/paginacao";
import { Icone } from "@/components/icone";
import { buttonClass, cx } from "@/components/ui";
import { Lista } from "@/components/lista";
import { Notificacoes } from "@/components/notificacoes";
import { TopoPagina } from "@/components/topo-campo";
import { PaginacaoRodape } from "@/components/paginacao-rodape";
import { DiasDaPelada } from "./dias-da-pelada";

/**
 * Início. Quem vê uma pelada só já cai nos dias dela; com duas ou mais, escolhe
 * na lista (o admin do sistema vê todas).
 */
export default async function HomePage({ searchParams }: PageProps<"/">) {
  const session = await requireUser();
  const query = await searchParams;
  const supabase = await createClient();
  const page = Math.max(1, Math.trunc(Number(query.p)) || 1);
  const hoje = today();

  const [groups, voting, mine] = await Promise.all([
    supabase.from("groups").select("id, name", { count: "exact" }).order("name").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    supabase
      .from("peladas")
      .select("id, day, group:groups!inner(name), pelada_players(athlete_id)")
      .eq("status", "closed")
      .gt("voting_closes_at", new Date().toISOString())
      .order("day", { ascending: false }),
    supabase.from("athletes").select("id").eq("user_id", session.userId),
  ]);
  // página além da última: volta para a primeira
  if (groups.error?.code === "PGRST103") redirect("/");
  const error = groups.error ?? voting.error ?? mine.error;
  if (error) throw new Error("Falha ao carregar as peladas", { cause: error });
  const list = groups.data!;
  const only = groups.count === 1 ? await requirePelada(list[0].id) : null;

  // próximo dia de fut de cada pelada da página
  const days = !only && list.length
    ? await supabase
        .from("peladas")
        .select("group_id, day")
        .in("group_id", list.map((g) => g.id))
        .eq("status", "open")
        .gte("day", hoje)
        .order("day")
    : null;
  if (days?.error) throw new Error("Falha ao carregar os dias de fut", { cause: days.error });
  const nextDay = (groupId: string) => days?.data?.find((d) => d.group_id === groupId)?.day;

  // Votação aberta em que eu joguei e ainda não votei.
  let pendingVote: NonNullable<typeof voting.data>[number] | undefined;
  if (voting.data!.length) {
    const votes = await supabase.from("votes").select("pelada_id").in("pelada_id", voting.data!.map((p) => p.id));
    const myIds = new Set(mine.data!.map((a) => a.id));
    pendingVote = voting.data!.find(
      (p) => p.pelada_players.some((x) => myIds.has(x.athlete_id)) && !votes.data?.some((v) => v.pelada_id === p.id),
    );
  }

  return (
    <>
      <TopoPagina titulo={only ? only.groupName : "Peladas"} menor={!!only} />

      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-6 px-tela pt-6">
        {pendingVote && (
          <Link href={`/dias/${pendingVote.id}/votar`} className="flex min-h-20 items-center gap-4 rounded-2xl bg-folha px-5 py-3">
            <Icone nome="voto" tamanho={32} />
            <span className="tipo-texto font-semibold">
              Vote no MVP e no bagre
              <span className="tipo-apoio block font-medium">
                {pendingVote.group.name}, {formatDayShort(pendingVote.day)}
              </span>
            </span>
          </Link>
        )}

        <Notificacoes variant="convite" />

        {only ? (
          <DiasDaPelada session={only} page={query.p} href={(n) => (n > 1 ? `/?p=${n}` : "/")} destaque={!pendingVote} comAbas />
        ) : list.length === 0 ? (
          <p className="tipo-texto text-texto-apoio">
            {session.isSystemAdmin
              ? "Nenhuma pelada ainda. Crie a primeira."
              : "Você ainda não está em nenhuma pelada. Peça para o admin adicionar você."}
          </p>
        ) : (
          <Lista>
            {list.map((g) => {
              const next = nextDay(g.id);
              return (
                <li key={g.id}>
                  <Link href={`/peladas/${g.id}`} className="flex min-h-20 items-center justify-between gap-4 py-3">
                    <span className="min-w-0">
                      <span className="tipo-tela block break-words">{g.name}</span>
                      <span className="tipo-apoio text-texto-apoio">
                        {next ? `Próximo fut: ${formatDayShort(next)}` : "Sem fut marcado"}
                      </span>
                    </span>
                    <svg viewBox="0 0 12 20" className="h-5 w-3 shrink-0 text-musgo" aria-hidden>
                      <path d="M2 2L10 10L2 18" fill="none" stroke="currentColor" strokeWidth="3" />
                    </svg>
                  </Link>
                </li>
              );
            })}
          </Lista>
        )}
        {!only && list.length > 0 && (
          <PaginacaoRodape
            total={groups.count ?? list.length}
            page={page}
            size={PAGE_SIZE}
            href={(n) => (n > 1 ? `/?p=${n}` : "/")}
            singular="pelada"
            plural="peladas"
            comAbas
          />
        )}

        {session.isSystemAdmin && list.length === 0 && (
          <Link href="/peladas/nova" className={cx(buttonClass(pendingVote ? "ghost" : "primary"), "mt-auto w-full shrink-0")}>
            Nova pelada
          </Link>
        )}
      </div>
    </>
  );
}
