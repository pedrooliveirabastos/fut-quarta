import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/ui";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { getPelada, getPresence } from "@/lib/jornada/data";
import { PresenceEditor } from "./presence-editor";

export const metadata: Metadata = { title: "Lista de presença" };

export default async function PresencePage({ params }: PageProps<"/peladas/[id]/presenca">) {
  const { id } = await params;
  const { session, supabase, pelada } = await getPelada(id);
  if (!session.isAdmin) redirect(`/peladas/${id}`);

  const [{ data: athletes, error }, presence] = await Promise.all([
    supabase.from("athletes").select("id, name, is_guest").eq("group_id", pelada.group_id).order("name"),
    getPresence(id),
  ]);
  if (error) throw new Error("Falha ao carregar os jogadores", { cause: error });
  const present = new Map(presence.map((p) => [p.athleteId, p]));

  return (
    <>
      <TopoPagina titulo="Quem vai?" voltar={{ href: `/peladas/${id}`, label: "Pelada" }}>
        <p className="tipo-apoio">
          {presence.length} {presence.length === 1 ? "confirmado" : "confirmados"}
        </p>
      </TopoPagina>
      <Conteudo>
        <PresenceEditor
          peladaId={id}
          athletes={athletes.map((a) => ({
            id: a.id,
            name: a.name,
            isGuest: a.is_guest,
            present: present.has(a.id),
            isGoalkeeper: present.get(a.id)?.isGoalkeeper ?? false,
          }))}
        />
        <Link href={`/peladas/${id}`} className={`${buttonClass("primary")} mb-8 w-full`}>
          Pronto
        </Link>
      </Conteudo>
    </>
  );
}
