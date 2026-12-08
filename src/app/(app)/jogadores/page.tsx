import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Icone } from "@/components/icone";
import { LinhaLista, Lista } from "@/components/lista";
import { Conteudo, Topo } from "@/components/topo-campo";
import { RoleToggle } from "./role-toggle";

export const metadata: Metadata = { title: "Jogadores" };

export default async function PlayersPage() {
  const session = await requireUser();
  const supabase = await createClient();

  const [{ data: members, error: membersError }, { data: totalRows, error: totalsError }] = await Promise.all([
    supabase
      .from("group_members")
      .select("user_id, role, profile:profiles!inner(display_name)")
      .eq("group_id", session.groupId),
    // A soma é feita no banco (uma linha por jogador): não esbarra no limite de linhas da API.
    supabase.from("group_player_totals").select("user_id, goals, assists").eq("group_id", session.groupId),
  ]);
  if (membersError || totalsError) {
    throw new Error("Falha ao carregar o ranking", { cause: membersError ?? totalsError });
  }

  const totals = new Map(totalRows.map((t) => [t.user_id, { goals: t.goals ?? 0, assists: t.assists ?? 0 }]));

  const rows = members
    .map((m) => ({
      userId: m.user_id,
      role: m.role,
      name: m.profile.display_name,
      ...(totals.get(m.user_id) ?? { goals: 0, assists: 0 }),
    }))
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists || a.name.localeCompare(b.name));

  return (
    <>
      <Topo titulo="Jogadores" numero={rows.length} legenda="no grupo" />
      <Conteudo>
        <section>
          <h2 className="tipo-texto flex items-center gap-2 font-semibold">
            <span className="text-musgo">
              <Icone nome="gol" tamanho={32} />
            </span>
            Ranking por gols
          </h2>
          <Lista className="mt-2">
            {rows.map((r, i) => (
              <li key={r.userId} className="flex items-center gap-3">
                <span className="tipo-botao w-8 shrink-0">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <LinhaLista
                    titulo={r.name}
                    apoio={
                      <>
                        <span className="tipo-botao text-quase-preto">{r.goals}</span> gols ·{" "}
                        <span className="tipo-botao text-quase-preto">{r.assists}</span> assist.
                        {r.role === "admin" && " · admin"}
                      </>
                    }
                    estado={
                      session.isAdmin && r.userId !== session.userId ? (
                        <RoleToggle userId={r.userId} role={r.role} />
                      ) : undefined
                    }
                  />
                </div>
              </li>
            ))}
          </Lista>
        </section>
      </Conteudo>
    </>
  );
}
