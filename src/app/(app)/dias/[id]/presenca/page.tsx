import type { Metadata } from "next";
import Form from "next/form";
import { redirect } from "next/navigation";
import { PaginacaoRodape } from "@/components/paginacao-rodape";
import { SubmitButton } from "@/components/submit-button";
import { buttonClass, campoClass, cx } from "@/components/ui";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { getPelada, getPresence } from "@/lib/jornada/data";
import { PAGE_SIZE, pageNumber } from "@/lib/paginacao";
import { confirmListAction } from "../actions";
import { PresenceEditor } from "./presence-editor";

export const metadata: Metadata = { title: "Lista de presença" };

// busca sem acento e sem diferenciar maiúscula
const key = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default async function PresencePage({ params, searchParams }: PageProps<"/dias/[id]/presenca">) {
  const { id } = await params;
  const query = await searchParams;
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 40) : "";
  const { session, supabase, pelada } = await getPelada(id);
  if (!session.isAdmin) redirect(`/dias/${id}`);

  const [athletes, members, presence, keepers] = await Promise.all([
    supabase.from("athletes").select("id, name, user_id, profile:profiles!athletes_user_id_fkey(display_name, activated_at)").eq("group_id", pelada.group_id).order("name"),
    supabase.from("group_members").select("user_id").eq("group_id", pelada.group_id),
    getPresence(id),
    // quem já jogou de goleiro em alguma partida desta pelada
    supabase
      .from("games")
      .select("game_players!inner(athlete_id), peladas!inner(group_id)")
      .eq("game_players.is_goalkeeper", true)
      .eq("peladas.group_id", pelada.group_id),
  ]);
  const error = athletes.error ?? members.error ?? keepers.error;
  if (error) throw new Error("Falha ao carregar os jogadores", { cause: error });
  const present = new Map(presence.map((p) => [p.athleteId, p]));
  const wasKeeper = new Set(keepers.data!.flatMap((g) => g.game_players.map((p) => p.athlete_id)));
  // quem saiu da pelada só aparece se já estiver neste dia
  const member = new Set(members.data!.map((m) => m.user_id));
  const options = athletes.data!.filter((a) => (a.user_id && member.has(a.user_id)) || present.has(a.id));

  const term = key(search);
  const filtered = term ? options.filter((a) => key(a.name).includes(term) || key(a.profile?.display_name ?? "").includes(term)) : options;
  const page = pageNumber(query.p, filtered.length, PAGE_SIZE);
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const href = (n: number) => {
    const p = new URLSearchParams();
    if (search) p.set("q", search);
    if (n > 1) p.set("p", String(n));
    const qs = p.toString();
    return `/dias/${id}/presenca${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <TopoPagina titulo="Quem vai?" voltar={{ href: `/dias/${id}`, label: "Dia" }}>
        <p className="tipo-apoio">
          {presence.length} {presence.length === 1 ? "confirmado" : "confirmados"}
        </p>
      </TopoPagina>
      <Conteudo>
        <div className="flex flex-col gap-6">
          <Form action="" scroll={false} replace className="flex gap-2">
            <input
              type="search"
              name="q"
              defaultValue={search}
              aria-label="Buscar jogador por apelido ou nome"
              placeholder="Buscar por apelido ou nome"
              className={cx(campoClass, "min-w-0 flex-1 border-texto-apoio")}
            />
            <button type="submit" aria-label="Buscar jogador" className={buttonClass("compact")}>
              Buscar
            </button>
          </Form>
          {term && filtered.length === 0 && <p className="tipo-apoio text-texto-apoio">Ninguém com esse nome. Crie o jogador abaixo.</p>}
          <PresenceEditor
            peladaId={id}
            athletes={visible.map((a) => ({
              id: a.id,
              name: a.name,
              fullName: a.profile?.display_name ?? a.name,
              active: Boolean(a.profile?.activated_at),
              present: present.has(a.id),
              isGoalkeeper: present.get(a.id)?.isGoalkeeper ?? false,
              wasGoalkeeper: wasKeeper.has(a.id),
            }))}
          />
          <form action={confirmListAction.bind(null, id)} className="mb-8 flex flex-col gap-2">
            <SubmitButton className="w-full" pendingText="Confirmando…">
              Pronto
            </SubmitButton>
            <p className="tipo-apoio text-texto-apoio">
              Confirma a lista e avisa quem está nela e tem as notificações ligadas. Quem já foi avisado não recebe de novo.
            </p>
          </form>
        </div>
      </Conteudo>
      <PaginacaoRodape total={filtered.length} page={page} size={PAGE_SIZE} href={href} singular="jogador" plural="jogadores" />
    </>
  );
}
