import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatMatchDate } from "@/lib/datetime";
import { uuidSchema } from "@/lib/validation/schemas";
import { Card } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { StatusBadge } from "@/components/status-badge";
import { setMatchPlayersAction, setMatchStatusAction } from "../../actions";
import { MyStatsForm } from "./my-stats-form";

export default async function MatchPage({ params }: PageProps<"/partidas/[id]">) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();

  const session = await requireUser();
  const supabase = await createClient();

  // RLS garante que só membros do grupo enxergam a partida.
  const { data: match } = await supabase
    .from("matches")
    .select("id, played_at, location, notes, status")
    .eq("id", id)
    .maybeSingle();
  if (!match) notFound();

  const [{ data: players }, { data: stats }] = await Promise.all([
    supabase
      .from("match_players")
      .select("user_id, profile:profiles!inner(display_name)")
      .eq("match_id", id),
    supabase.from("player_stats").select("user_id, goals, assists").eq("match_id", id),
  ]);

  const statsByUser = new Map((stats ?? []).map((s) => [s.user_id, s]));
  const rows = (players ?? [])
    .map((p) => ({
      userId: p.user_id,
      name: p.profile.display_name,
      goals: statsByUser.get(p.user_id)?.goals ?? 0,
      assists: statsByUser.get(p.user_id)?.assists ?? 0,
    }))
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists || a.name.localeCompare(b.name));

  const amIPlaying = rows.some((r) => r.userId === session.userId);
  const myStats = statsByUser.get(session.userId);

  // Só o admin precisa da lista completa do elenco (para escalar).
  const members = session.isAdmin
    ? (
        await supabase
          .from("group_members")
          .select("user_id, profile:profiles!inner(display_name)")
          .eq("group_id", session.groupId)
      ).data ?? []
    : [];
  const playingIds = new Set(rows.map((r) => r.userId));

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-tela pt-5">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold capitalize">{formatMatchDate(match.played_at)}</h1>
            <p className="text-sm text-muted-foreground">{match.location ?? "Local a definir"}</p>
          </div>
          <StatusBadge status={match.status} />
        </div>
        {match.notes && <p className="mt-3 whitespace-pre-line text-sm">{match.notes}</p>}
      </Card>

      {amIPlaying && (
        <Card>
          <h2 className="mb-3 font-semibold">Minhas estatísticas</h2>
          {match.status === "open" || session.isAdmin ? (
            <MyStatsForm matchId={match.id} goals={myStats?.goals ?? 0} assists={myStats?.assists ?? 0} />
          ) : (
            <p className="text-sm text-muted-foreground">Partida encerrada — estatísticas travadas.</p>
          )}
        </Card>
      )}

      <Card>
        <h2 className="mb-3 font-semibold">Jogadores ({rows.length})</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ninguém escalado ainda.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="py-1 font-medium">Jogador</th>
                <th className="w-14 py-1 text-center font-medium">Gols</th>
                <th className="w-14 py-1 text-center font-medium">Assist.</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.userId} className="border-t border-border">
                  <td className={`py-2.5 ${r.userId === session.userId ? "font-semibold" : ""}`}>{r.name}</td>
                  <td className="py-2.5 text-center tabular-nums">{r.goals}</td>
                  <td className="py-2.5 text-center tabular-nums">{r.assists}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {session.isAdmin && (
        <>
          <Card>
            <h2 className="mb-3 font-semibold">Escalar jogadores</h2>
            <form action={setMatchPlayersAction.bind(null, match.id)} className="flex flex-col gap-3">
              <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {members
                  .sort((a, b) => a.profile.display_name.localeCompare(b.profile.display_name))
                  .map((m) => (
                    <li key={m.user_id}>
                      <label className="flex min-h-11 items-center gap-3 rounded-xl px-2 hover:bg-muted">
                        <input
                          type="checkbox"
                          name="players"
                          value={m.user_id}
                          defaultChecked={playingIds.has(m.user_id)}
                          className="size-5 accent-brand"
                        />
                        {m.profile.display_name}
                      </label>
                    </li>
                  ))}
              </ul>
              <SubmitButton pendingText="Salvando…">Salvar escalação</SubmitButton>
            </form>
          </Card>

          <form action={setMatchStatusAction.bind(null, match.id, match.status === "open" ? "closed" : "open")}>
            <SubmitButton variant="ghost" className="w-full" pendingText="Atualizando…">
              {match.status === "open" ? "Encerrar partida (trava estatísticas)" : "Reabrir partida"}
            </SubmitButton>
          </form>
        </>
      )}
    </div>
  );
}
