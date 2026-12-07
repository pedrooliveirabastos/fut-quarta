import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui";
import { RoleToggle } from "./role-toggle";

export const metadata: Metadata = { title: "Jogadores" };

export default async function PlayersPage() {
  const session = await requireUser();
  const supabase = await createClient();

  const [{ data: members }, { data: stats }] = await Promise.all([
    supabase
      .from("group_members")
      .select("user_id, role, profile:profiles!inner(display_name)")
      .eq("group_id", session.groupId),
    supabase.from("player_stats").select("user_id, goals, assists"),
  ]);

  const totals = new Map<string, { goals: number; assists: number }>();
  for (const s of stats ?? []) {
    const t = totals.get(s.user_id) ?? { goals: 0, assists: 0 };
    t.goals += s.goals;
    t.assists += s.assists;
    totals.set(s.user_id, t);
  }

  const rows = (members ?? [])
    .map((m) => ({
      userId: m.user_id,
      role: m.role,
      name: m.profile.display_name,
      ...(totals.get(m.user_id) ?? { goals: 0, assists: 0 }),
    }))
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists || a.name.localeCompare(b.name));

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-tela pt-5">
      <h1 className="text-xl font-bold">Jogadores ({rows.length})</h1>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.userId}>
            <Card className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {r.name}
                  {r.role === "admin" && (
                    <span className="ml-2 rounded-full bg-brand/15 px-2 py-0.5 text-xs font-semibold text-brand">
                      admin
                    </span>
                  )}
                </p>
                <p className="text-sm text-muted-foreground">
                  {r.goals} gols · {r.assists} assist.
                </p>
              </div>
              {session.isAdmin && r.userId !== session.userId && <RoleToggle userId={r.userId} role={r.role} />}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
