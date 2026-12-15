import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/ui";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { getPelada, getPresence } from "@/lib/jornada/data";
import { PresenceEditor } from "./presence-editor";

export const metadata: Metadata = { title: "Lista de presença" };

export default async function PresencePage({ params }: PageProps<"/dias/[id]/presenca">) {
  const { id } = await params;
  const { session, supabase, pelada } = await getPelada(id);
  if (!session.isAdmin) redirect(`/dias/${id}`);

  const [athletes, members, presence] = await Promise.all([
    supabase.from("athletes").select("id, name, user_id, profile:profiles!athletes_user_id_fkey(display_name, activated_at)").eq("group_id", pelada.group_id).order("name"),
    supabase.from("group_members").select("user_id").eq("group_id", pelada.group_id),
    getPresence(id),
  ]);
  const error = athletes.error ?? members.error;
  if (error) throw new Error("Falha ao carregar os jogadores", { cause: error });
  const present = new Map(presence.map((p) => [p.athleteId, p]));
  // quem saiu da pelada só aparece se já estiver neste dia
  const member = new Set(members.data!.map((m) => m.user_id));
  const options = athletes.data!.filter((a) => (a.user_id && member.has(a.user_id)) || present.has(a.id));

  return (
    <>
      <TopoPagina titulo="Quem vai?" voltar={{ href: `/dias/${id}`, label: "Dia" }}>
        <p className="tipo-apoio">
          {presence.length} {presence.length === 1 ? "confirmado" : "confirmados"}
        </p>
      </TopoPagina>
      <Conteudo>
        <PresenceEditor
          peladaId={id}
          athletes={options.map((a) => ({
            id: a.id,
            name: a.name,
            fullName: a.profile?.display_name ?? a.name,
            active: Boolean(a.profile?.activated_at),
            present: present.has(a.id),
            isGoalkeeper: present.get(a.id)?.isGoalkeeper ?? false,
          }))}
        />
        <Link href={`/dias/${id}`} className={`${buttonClass("primary")} mb-8 w-full`}>
          Pronto
        </Link>
      </Conteudo>
    </>
  );
}
