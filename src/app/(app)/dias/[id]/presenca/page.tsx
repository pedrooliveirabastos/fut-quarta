import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPelada, getPresence } from "@/lib/jornada/data";
import { PresenceEditor } from "./presence-editor";

export const metadata: Metadata = { title: "Lista de presença" };

export default async function PresencePage({ params }: PageProps<"/dias/[id]/presenca">) {
  const { id } = await params;
  const { session, supabase, pelada } = await getPelada(id);
  if (!session.isAdmin) redirect(`/dias/${id}`);

  const [athletes, members, presence, keepers] = await Promise.all([
    supabase.from("athletes").select("id, name, user_id, profile:profiles!athletes_user_id_fkey(display_name, activated_at, avatar_v)").eq("group_id", pelada.group_id).order("name"),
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

  return (
    <PresenceEditor
      peladaId={id}
      backHref={`/dias/${id}`}
      athletes={options.map((a) => ({
        id: a.id,
        name: a.name,
        fullName: a.profile?.display_name ?? a.name,
        active: Boolean(a.profile?.activated_at),
        userId: a.user_id,
        avatarV: a.profile?.avatar_v ?? null,
        present: present.has(a.id),
        isGoalkeeper: present.get(a.id)?.isGoalkeeper ?? false,
        wasGoalkeeper: wasKeeper.has(a.id),
      }))}
    />
  );
}
