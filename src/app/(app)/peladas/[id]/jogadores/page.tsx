import type { Metadata } from "next";
import Form from "next/form";
import { notFound } from "next/navigation";
import { Detalhe, LinhaFolha } from "@/components/linha-folha";
import { LinhaLista, Lista } from "@/components/lista";
import { NewPlayerForm } from "@/components/new-player-form";
import { Paginacao, PaginacaoRodape } from "@/components/paginacao-rodape";
import { PlayerAdmin } from "@/components/player-admin";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { buttonClass, campoClass, cx, Secao } from "@/components/ui";
import { requirePeladaAdmin } from "@/lib/auth/session";
import { pageNumber } from "@/lib/paginacao";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/schemas";
import { AddMember, MemberActions } from "./role-toggle";

export const metadata: Metadata = { title: "Jogadores" };

const SIZE = 20;
const ADD_SIZE = 10;
// teto da função users_to_add: a lista de quem pode entrar é paginada aqui, na tela
const ADD_MAX = 500;
// busca sem acento e sem diferenciar maiúscula
const key = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default async function PlayersPage({ params, searchParams }: PageProps<"/peladas/[id]/jogadores">) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const session = await requirePeladaAdmin(id);
  const query = await searchParams;
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 40) : "";
  const find = typeof query.m === "string" ? query.m.trim().slice(0, 40) : "";
  const supabase = await createClient();

  const [members, phones, others] = await Promise.all([
    supabase.from("group_members").select("user_id, role, profile:profiles!inner(display_name, nickname, activated_at)").eq("group_id", session.groupId),
    // o RLS só entrega o celular dos outros para admin
    supabase.from("profile_phones").select("user_id, phone"),
    supabase.rpc("users_to_add", { p_group_id: session.groupId, p_search: search, p_limit: ADD_MAX }),
  ]);
  const error = members.error ?? phones.error ?? others.error;
  if (error) throw new Error("Falha ao carregar os jogadores", { cause: error });

  const phoneOf = new Map(phones.data!.map((p) => [p.user_id, p.phone]));
  const rows = members
    .data!.map((m) => ({
      userId: m.user_id,
      role: m.role,
      name: m.profile.display_name,
      nickname: m.profile.nickname,
      active: m.profile.activated_at !== null,
    }))
    .sort((a, b) => a.nickname.localeCompare(b.nickname));
  const available = others.data!;

  const term = key(find);
  const filtered = term ? rows.filter((r) => key(r.nickname).includes(term) || key(r.name).includes(term)) : rows;
  const page = pageNumber(query.p, filtered.length, SIZE);
  const visible = filtered.slice((page - 1) * SIZE, page * SIZE);

  const addPage = pageNumber(query.a, available.length, ADD_SIZE);
  const addVisible = available.slice((addPage - 1) * ADD_SIZE, addPage * ADD_SIZE);

  // links vivos só dos jogadores sem conta que aparecem nesta página
  const inactive = visible.filter((r) => !r.active).map((r) => r.userId);
  const invited = inactive.length ? await supabase.rpc("invited_players", { p_ids: inactive }) : null;
  if (invited?.error) throw new Error("Falha ao carregar os links", { cause: invited.error });
  const withLink = new Set(invited?.data ?? []);

  const href = (patch: { p?: number; a?: number }) => {
    const p = new URLSearchParams();
    if (find) p.set("m", find);
    if (search) p.set("q", search);
    const pg = patch.p ?? page;
    const a = patch.a ?? addPage;
    if (pg > 1) p.set("p", String(pg));
    if (a > 1) p.set("a", String(a));
    const qs = p.toString();
    return `/peladas/${session.groupId}/jogadores${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <TopoPagina titulo="Jogadores" voltar={{ href: `/peladas/${session.groupId}`, label: session.groupName }} />
      <Conteudo>
        <div className="flex flex-col gap-6">
          <Secao titulo={`Na pelada (${rows.length})`}>
            <Form action="" scroll={false} replace className="mb-2 flex gap-2">
              <input
                type="search"
                name="m"
                defaultValue={find}
                aria-label="Buscar na pelada por nome ou apelido"
                placeholder="Buscar na pelada"
                className={cx(campoClass, "min-w-0 flex-1 border-texto-apoio")}
              />
              <button type="submit" aria-label="Buscar na pelada" className={buttonClass("compact")}>
                Buscar
              </button>
            </Form>
            {filtered.length === 0 ? (
              <p className="tipo-apoio text-texto-apoio">Ninguém com esse nome na pelada.</p>
            ) : (
              <Lista>
                {visible.map((r) => {
                  const phone = phoneOf.get(r.userId);
                  // tirar ou remover um admin é só com o admin do sistema
                  const canManage = r.userId !== session.userId && (r.role === "player" || session.isSystemAdmin);
                  return (
                    <li key={r.userId}>
                      <LinhaFolha titulo={r.nickname} estado={r.role === "admin" ? "admin" : r.active ? undefined : "sem conta"}>
                        <Detalhe rotulo="Nome">{r.name}</Detalhe>
                        <Detalhe rotulo="Papel na pelada">{r.role === "admin" ? "Admin" : "Jogador"}</Detalhe>
                        <Detalhe rotulo="Conta">{r.active ? "Tem conta" : "Sem conta ainda"}</Detalhe>
                        {phone && <Detalhe rotulo="Celular">{phone}</Detalhe>}
                        {!r.active && <PlayerAdmin userId={r.userId} name={r.name} nickname={r.nickname} invited={withLink.has(r.userId)} />}
                        {canManage && <MemberActions groupId={session.groupId} userId={r.userId} name={r.nickname} role={r.role} />}
                      </LinhaFolha>
                    </li>
                  );
                })}
              </Lista>
            )}
          </Secao>

          <Secao titulo="Jogador novo">
            <NewPlayerForm groupId={session.groupId} />
          </Secao>

          <Secao titulo="Adicionar jogador que já existe">
            <Form action="" scroll={false} replace className="flex gap-2">
              <input
                type="search"
                name="q"
                defaultValue={search}
                aria-label="Buscar por nome ou apelido"
                placeholder="Nome ou apelido"
                className={cx(campoClass, "min-w-0 flex-1 border-texto-apoio")}
              />
              <button type="submit" aria-label="Buscar jogador que já existe" className={buttonClass("compact")}>
                Buscar
              </button>
            </Form>
            {available.length === 0 ? (
              <p className="tipo-apoio mt-3 text-texto-apoio">
                {search ? "Ninguém com esse nome fora da pelada." : "Todos os cadastrados já estão na pelada."}
              </p>
            ) : (
              <Lista>
                {addVisible.map((u) => (
                  <li key={u.user_id}>
                    <LinhaLista
                      titulo={u.display_name}
                      apoio={u.nickname !== u.display_name ? u.nickname : undefined}
                      estado={<AddMember groupId={session.groupId} userId={u.user_id} name={u.display_name} />}
                    />
                  </li>
                ))}
              </Lista>
            )}
            {available.length > 0 && (
              <Paginacao
                label="Paginação de quem pode entrar"
                total={available.length}
                page={addPage}
                size={ADD_SIZE}
                href={(n) => href({ a: n })}
                singular="jogador"
                plural="jogadores"
              />
            )}
          </Secao>
        </div>
      </Conteudo>
      <PaginacaoRodape total={filtered.length} page={page} size={SIZE} href={(n) => href({ p: n })} singular="jogador" plural="jogadores" />
    </>
  );
}
