import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { LinhaLista, Lista } from "@/components/lista";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { RoleToggle } from "./role-toggle";

export const metadata: Metadata = { title: "Jogadores" };

export default async function PlayersPage() {
  const session = await requireAdmin();
  const supabase = await createClient();

  const { data: members, error } = await supabase
    .from("group_members")
    .select("user_id, role, profile:profiles!inner(display_name)")
    .eq("group_id", session.groupId);
  if (error) throw new Error("Falha ao carregar os jogadores", { cause: error });

  const rows = members
    .map((m) => ({ userId: m.user_id, role: m.role, name: m.profile.display_name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <TopoPagina titulo="Jogadores" voltar={{ href: "/perfil", label: "Perfil" }} />
      <Conteudo>
        <Lista>
          {rows.map((r) => (
            <li key={r.userId}>
              <LinhaLista
                titulo={r.name}
                apoio={r.role === "admin" ? "admin" : "jogador"}
                estado={r.userId !== session.userId ? <RoleToggle userId={r.userId} role={r.role} /> : undefined}
              />
            </li>
          ))}
        </Lista>
      </Conteudo>
    </>
  );
}
