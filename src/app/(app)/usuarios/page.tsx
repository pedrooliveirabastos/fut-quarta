import type { Metadata } from "next";
import { Detalhe, LinhaFolha } from "@/components/linha-folha";
import { Lista } from "@/components/lista";
import { PaginacaoRodape } from "@/components/paginacao-rodape";
import { PlayerAdmin } from "@/components/player-admin";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { BuscaJogador } from "@/components/busca-jogador";
import { Secao } from "@/components/ui";
import { requireSystemAdmin } from "@/lib/auth/session";
import { pageNumber } from "@/lib/paginacao";
import { createClient } from "@/lib/supabase/server";
import { NovoUsuario } from "./new-user-form";

export const metadata: Metadata = { title: "Usuários" };

const SIZE = 20;
// busca sem acento e sem diferenciar maiúscula
const key = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default async function UsersPage({ searchParams }: PageProps<"/usuarios">) {
  await requireSystemAdmin();
  const query = await searchParams;
  const supabase = await createClient();

  // são poucas dezenas de pessoas: busca (sem acento, sem diferenciar caixa) e página são feitas aqui
  const { data: all, error } = await supabase
    .from("profiles")
    .select("id, display_name, nickname, activated_at")
    .order("display_name")
    .range(0, 999);
  if (error) throw new Error("Falha ao carregar os usuários", { cause: error });
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 40) : "";
  const term = key(search);
  const found = term ? all.filter((u) => key(u.display_name).includes(term) || key(u.nickname).includes(term)) : all;
  const total = found.length;
  const page = pageNumber(query.p, total, SIZE);
  const data = found.slice((page - 1) * SIZE, page * SIZE);
  const inactive = data.filter((u) => !u.activated_at).map((u) => u.id);
  const invited = inactive.length ? await supabase.rpc("invited_players", { p_ids: inactive }) : null;
  if (invited?.error) throw new Error("Falha ao carregar os links", { cause: invited.error });
  const withLink = new Set(invited?.data ?? []);

  // quem é admin: do sistema (função própria, a tabela é privada) e de cada pelada
  const ids = data.map((u) => u.id);
  const [sysAdmins, peladaAdmins] = await Promise.all([
    supabase.rpc("system_admins_among", { p_ids: ids }),
    supabase.from("group_members").select("user_id, group:groups(name)").eq("role", "admin").in("user_id", ids),
  ]);
  if (sysAdmins.error) throw new Error("Falha ao carregar os admins", { cause: sysAdmins.error });
  if (peladaAdmins.error) throw new Error("Falha ao carregar os admins", { cause: peladaAdmins.error });
  const isSystemAdmin = new Set(sysAdmins.data);
  const adminOf = new Map<string, string[]>();
  for (const m of peladaAdmins.data) {
    if (m.group) adminOf.set(m.user_id, [...(adminOf.get(m.user_id) ?? []), m.group.name]);
  }
  const adminRoles = (id: string) => [...(isSystemAdmin.has(id) ? ["Admin do sistema"] : []), ...(adminOf.get(id) ?? []).sort().map((n) => `Admin da pelada ${n}`)];

  return (
    <>
      <TopoPagina titulo="Usuários" voltar={{ href: "/perfil", label: "Perfil" }} />
      <Conteudo>
        <div className="flex flex-col gap-6">
          <Secao titulo={`Jogadores (${all.length})`}>
            <div className="mb-2">
              <BuscaJogador param="q" reset={["p"]} defaultValue={search} className="w-full" />
            </div>
            {total === 0 && <p className="tipo-apoio text-texto-apoio">Ninguém com esse nome.</p>}
            <Lista>
              {data.map((u) => (
                <li key={u.id}>
                  <LinhaFolha titulo={u.display_name} estado={u.activated_at ? undefined : "sem conta"}>
                    <Detalhe rotulo="Apelido">{u.nickname}</Detalhe>
                    <Detalhe rotulo="Conta">{u.activated_at ? "Tem conta" : "Sem conta ainda"}</Detalhe>
                    {adminRoles(u.id).length > 0 && (
                      <Detalhe rotulo="Admin">
                        {adminRoles(u.id).map((r) => (
                          <span key={r} className="block">
                            {r}
                          </span>
                        ))}
                      </Detalhe>
                    )}
                    {!u.activated_at && <PlayerAdmin userId={u.id} name={u.display_name} nickname={u.nickname} invited={withLink.has(u.id)} />}
                  </LinhaFolha>
                </li>
              ))}
            </Lista>
          </Secao>
        </div>
      </Conteudo>
      <PaginacaoRodape
        acao={<NovoUsuario />}
        total={total}
        page={page}
        size={SIZE}
        href={(n) => {
          const p = new URLSearchParams();
          if (search) p.set("q", search);
          if (n > 1) p.set("p", String(n));
          const qs = p.toString();
          return qs ? `/usuarios?${qs}` : "/usuarios";
        }}
        singular="jogador"
        plural="jogadores"
      />
    </>
  );
}
