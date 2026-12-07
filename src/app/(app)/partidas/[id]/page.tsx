import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatMatchDate } from "@/lib/datetime";
import { uuidSchema } from "@/lib/validation/schemas";
import { Secao } from "@/components/ui";
import { Icone } from "@/components/icone";
import { Conteudo, Topo } from "@/components/topo-campo";
import { SubmitButton } from "@/components/submit-button";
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
              <form action={setMatchPlayersAction.bind(null, match.id)} className="flex flex-col gap-4">
                <ul className="divide-y divide-divisoria">
                  {members
                    .sort((a, b) => a.profile.display_name.localeCompare(b.profile.display_name))
                    .map((m) => (
                      <li key={m.user_id}>
                        <label className="tipo-texto flex min-h-toque items-center gap-3 py-2">
                          <input
                            type="checkbox"
                            name="players"
                            value={m.user_id}
                            defaultChecked={playingIds.has(m.user_id)}
                            className="size-5 accent-musgo"
                          />
                          {m.profile.display_name}
                        </label>
                      </li>
                    ))}
                </ul>
                {/* um botão principal por tela: se há estatística para salvar, este é secundário */}
                <SubmitButton variant={canEditMine ? "ghost" : "primary"} pendingText="Salvando…">
                  Salvar escalação
                </SubmitButton>
              </form>
            </Secao>

            <form action={setMatchStatusAction.bind(null, match.id, match.status === "open" ? "closed" : "open")}>
              <SubmitButton variant="ghost" className="w-full" pendingText="Atualizando…">
                {match.status === "open" ? "Encerrar partida" : "Reabrir partida"}
              </SubmitButton>
              {match.status === "open" && (
                <p className="tipo-apoio mt-2 text-center text-texto-apoio">Encerrar trava as estatísticas.</p>
              )}
            </form>
          </>
        )}
      </Conteudo>
    </>
  );
}
