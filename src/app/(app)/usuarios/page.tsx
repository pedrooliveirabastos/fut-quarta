import type { Metadata } from "next";
import { Detalhe, LinhaFolha } from "@/components/linha-folha";
import { Lista } from "@/components/lista";
import { PaginacaoRodape } from "@/components/paginacao-rodape";
import { PlayerAdmin } from "@/components/player-admin";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { Secao } from "@/components/ui";
import { requireSystemAdmin } from "@/lib/auth/session";
import { pageNumber } from "@/lib/paginacao";
import { createClient } from "@/lib/supabase/server";
import { NewUserForm } from "./new-user-form";

export const metadata: Metadata = { title: "Usuários" };

const SIZE = 20;

export default async function UsersPage({ searchParams }: PageProps<"/usuarios">) {
  await requireSystemAdmin();
  const query = await searchParams;
  const supabase = await createClient();

  // o total vem primeiro: assim a página pedida nunca passa da última
  const counted = await supabase.from("profiles").select("id", { count: "exact", head: true });
  if (counted.error) throw new Error("Falha ao contar os usuários", { cause: counted.error });
  const total = counted.count ?? 0;
  const page = pageNumber(query.p, total, SIZE);

  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, nickname, activated_at")
    .order("display_name")
    .range((page - 1) * SIZE, page * SIZE - 1);
  if (error) throw new Error("Falha ao carregar os usuários", { cause: error });
  const inactive = data.filter((u) => !u.activated_at).map((u) => u.id);
  const invited = inactive.length ? await supabase.rpc("invited_players", { p_ids: inactive }) : null;
  if (invited?.error) throw new Error("Falha ao carregar os links", { cause: invited.error });
  const withLink = new Set(invited?.data ?? []);

  return (
    <>
      <TopoPagina titulo="Usuários" voltar={{ href: "/perfil", label: "Perfil" }} />
      <Conteudo>
        <div className="flex flex-col gap-6">
          <Secao titulo="Novo usuário">
            <NewUserForm />
          </Secao>
          <Secao titulo={`Jogadores (${total})`}>
            <Lista>
              {data.map((u) => (
                <li key={u.id}>
                  <LinhaFolha titulo={u.display_name} estado={u.activated_at ? undefined : "sem conta"}>
                    <Detalhe rotulo="Apelido">{u.nickname}</Detalhe>
                    <Detalhe rotulo="Conta">{u.activated_at ? "Tem conta" : "Sem conta ainda"}</Detalhe>
                    {!u.activated_at && <PlayerAdmin userId={u.id} name={u.display_name} nickname={u.nickname} invited={withLink.has(u.id)} />}
                  </LinhaFolha>
                </li>
              ))}
            </Lista>
          </Secao>
        </div>
      </Conteudo>
      <PaginacaoRodape
        total={total}
        page={page}
        size={SIZE}
        href={(n) => (n > 1 ? `/usuarios?p=${n}` : "/usuarios")}
        singular="jogador"
        plural="jogadores"
      />
    </>
  );
}
