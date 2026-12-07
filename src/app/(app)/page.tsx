import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatMatchDate } from "@/lib/datetime";
import { Card, buttonClass } from "@/components/ui";
import { StatusBadge } from "@/components/status-badge";

export default async function MatchesPage() {
  const session = await requireUser();
  const supabase = await createClient();

  const { data: matches } = await supabase
    .from("matches")
    .select("id, played_at, location, status, match_players(count)")
    .eq("group_id", session.groupId)
    .order("played_at", { ascending: false })
    .limit(30);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Partidas</h1>
        {session.isAdmin && (
          <Link href="/admin" className={buttonClass("primary")}>
            + Nova
          </Link>
        )}
      </div>

      {!matches?.length ? (
        <Card className="text-center text-sm text-muted-foreground">
          Nenhuma partida cadastrada ainda.
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {matches.map((m) => (
            <li key={m.id}>
              <Link href={`/partidas/${m.id}`} className="block">
                <Card className="flex items-center justify-between gap-3 transition active:scale-[0.99]">
                  <div className="min-w-0">
                    <p className="font-semibold capitalize">{formatMatchDate(m.played_at)}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {m.location ?? "Local a definir"} · {m.match_players[0]?.count ?? 0} jogadores
                    </p>
                  </div>
                  <StatusBadge status={m.status} />
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
