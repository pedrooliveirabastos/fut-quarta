import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatMatchDate } from "@/lib/datetime";
import { uuidSchema } from "@/lib/validation/schemas";
import { Secao } from "@/components/ui";
import { Icone } from "@/components/icone";
import { Conteudo, Topo } from "@/components/topo-campo";
import { LineupForm } from "./lineup-form";
import { MatchStatusForm } from "./match-status-form";
import { MyStatsForm } from "./my-stats-form";

export default async function MatchPage({ params }: PageProps<"/partidas/[id]">) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();

  const session = await requireUser();
  const supabase = await createClient();

  // RLS garante que só membros do grupo enxergam a partida.
  const { data: match, error: matchError } = await supabase
    .from("matches")
    .select("id, played_at, location, notes, status")
    .eq("id", id)
    .maybeSingle();
  if (matchError) throw new Error("Falha ao carregar a partida", { cause: matchError });
  if (!match) notFound();

  const [{ data: players, error: playersError }, { data: stats, error: statsError }] = await Promise.all([
    supabase
      .from("match_players")
      .select("user_id, profile:profiles!inner(display_name)")
      .eq("match_id", id),
    supabase.from("player_stats").select("user_id, goals, assists").eq("match_id", id),
  ]);

  if (playersError || statsError) {
    throw new Error("Falha ao carregar a escalação", { cause: playersError ?? statsError });
  }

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
  const membersQuery = session.isAdmin
    ? await supabase
        .from("group_members")
        .select("user_id, profile:profiles!inner(display_name)")
        .eq("group_id", session.groupId)
    : null;
  if (membersQuery?.error) throw new Error("Falha ao carregar o elenco", { cause: membersQuery.error });
  const playingIds = new Set(rows.map((r) => r.userId));
  const members = (membersQuery?.data ?? [])
    .map((m) => ({ userId: m.user_id, name: m.profile.display_name, playing: playingIds.has(m.user_id) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const canEditMine = amIPlaying && (match.status === "open" || session.isAdmin);

  return (
    <>
      <Topo
        titulo={formatMatchDate(match.played_at)}
        numero={rows.length}
        legenda={rows.length === 1 ? "jogador" : "jogadores"}
      >
        <p className="tipo-texto mt-1">{match.location ?? "Local a definir"}</p>
        <p className="tipo-apoio font-semibold">{match.status === "open" ? "Aberta" : "Encerrada"}</p>
      </Topo>

      <Conteudo>
        {match.notes && <p className="tipo-texto whitespace-pre-line">{match.notes}</p>}

        {amIPlaying && (
          <Secao titulo="Minhas estatísticas">
            {canEditMine ? (
              <MyStatsForm matchId={match.id} goals={myStats?.goals ?? 0} assists={myStats?.assists ?? 0} />
            ) : (
              <p className="tipo-apoio text-texto-apoio">Partida encerrada — estatísticas travadas.</p>
            )}
          </Secao>
        )}

        <Secao titulo="Jogadores">
          {rows.length === 0 ? (
            <p className="tipo-apoio text-texto-apoio">Ninguém escalado ainda.</p>
          ) : (
            <table className="tipo-texto w-full">
              <thead className="text-left text-xs text-texto-apoio">
                <tr>
                  <th className="py-2 font-medium">Jogador</th>
                  <th className="w-16 py-2 text-center font-medium">
                    <span className="flex flex-col items-center gap-1">
                      <span className="text-musgo">
                        <Icone nome="gol" tamanho={32} />
                      </span>
                      Gols
                    </span>
                  </th>
                  <th className="w-16 py-2 text-center font-medium">
                    <span className="flex flex-col items-center gap-1">
                      <span className="text-musgo">
                        <Icone nome="assistencia" tamanho={32} />
                      </span>
                      Assist.
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.userId} className="border-t border-divisoria">
                    <td className={`py-3 ${r.userId === session.userId ? "font-semibold" : ""}`}>{r.name}</td>
                    <td className="tipo-botao py-3 text-center">{r.goals}</td>
                    <td className="tipo-botao py-3 text-center">{r.assists}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Secao>

        {session.isAdmin && (
          <>
            <Secao titulo="Escalar jogadores">
              {/* um botão principal por tela: se há estatística para salvar, este é secundário */}
              <LineupForm matchId={match.id} members={members} variant={canEditMine ? "ghost" : "primary"} />
            </Secao>

            <MatchStatusForm matchId={match.id} status={match.status} />
          </>
        )}
      </Conteudo>
    </>
  );
}
