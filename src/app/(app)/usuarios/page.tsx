import type { Metadata } from "next";
import { LinhaLista, Lista } from "@/components/lista";
import { PlayerAdmin } from "@/components/player-admin";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { Secao } from "@/components/ui";
import { VerMais } from "@/components/ver-mais";
import { requireSystemAdmin } from "@/lib/auth/session";
import { PAGE_SIZE, shownCount } from "@/lib/paginacao";
import { createClient } from "@/lib/supabase/server";
import { NewUserForm } from "./new-user-form";

export const metadata: Metadata = { title: "Usuários" };

export default async function UsersPage({ searchParams }: PageProps<"/usuarios">) {
  await requireSystemAdmin();
  const shown = shownCount((await searchParams).n);
  const supabase = await createClient();
  const { data, count, error } = await supabase
    .from("profiles")
    .select("id, display_name, nickname, activated_at", { count: "exact" })
    .order("display_name")
    .range(0, shown - 1);
  if (error) throw new Error("Falha ao carregar os usuários", { cause: error });
  const inactive = data.filter((u) => !u.activated_at).map((u) => u.id);
  const invited = inactive.length ? await supabase.rpc("invited_players", { p_ids: inactive }) : null;
  if (invited?.error) throw new Error("Falha ao carregar os links", { cause: invited.error });
  const withLink = new Set(invited?.data ?? []);

  return (
    <>
      <TopoPagina titulo="Usuários" voltar={{ href: "/perfil", label: "Perfil" }} />
      <Conteudo>
        <div className="flex flex-col gap-6 pb-8">
          <Secao titulo="Novo usuário">
            <NewUserForm />
          </Secao>
          <Secao titulo={`Jogadores (${count ?? data.length})`}>
            <Lista>
              {data.map((u) => (
                <li key={u.id}>
                  <LinhaLista
                    titulo={u.display_name}
                    apoio={[u.nickname !== u.display_name ? u.nickname : undefined, u.activated_at ? "ativo" : "sem conta"].filter(Boolean).join(", ")}
                  />
                  {!u.activated_at && <PlayerAdmin userId={u.id} name={u.display_name} nickname={u.nickname} invited={withLink.has(u.id)} />}
                </li>
              ))}
            </Lista>
            {(count ?? 0) > data.length && (
              <div className="mt-4">
                <VerMais href={`/usuarios?n=${shown + PAGE_SIZE}`} />
              </div>
            )}
          </Secao>
        </div>
      </Conteudo>
    </>
  );
}
