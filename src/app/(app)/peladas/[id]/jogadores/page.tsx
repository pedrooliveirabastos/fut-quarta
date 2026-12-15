import type { Metadata } from "next";
import Form from "next/form";
import { notFound } from "next/navigation";
import { LinhaLista, Lista } from "@/components/lista";
import { NewPlayerForm } from "@/components/new-player-form";
import { PlayerAdmin } from "@/components/player-admin";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { buttonClass, campoClass, cx, Secao } from "@/components/ui";
import { VerMais } from "@/components/ver-mais";
import { requirePeladaAdmin } from "@/lib/auth/session";
import { PAGE_SIZE, shownCount } from "@/lib/paginacao";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/schemas";
import { AddMember, MemberActions } from "./role-toggle";

export const metadata: Metadata = { title: "Jogadores" };

export default async function PlayersPage({ params, searchParams }: PageProps<"/peladas/[id]/jogadores">) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const session = await requirePeladaAdmin(id);
  const query = await searchParams;
  const shown = shownCount(query.n);
  const shownUsers = shownCount(query.u);
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 40) : "";
  const supabase = await createClient();

  const [members, phones, others] = await Promise.all([
    supabase.from("group_members").select("user_id, role, profile:profiles!inner(display_name, nickname, activated_at)").eq("group_id", session.groupId),
    // o RLS só entrega o celular dos outros para admin
    supabase.from("profile_phones").select("user_id, phone"),
    // um a mais para saber se há próxima página
    supabase.rpc("users_to_add", { p_group_id: session.groupId, p_search: search, p_limit: shownUsers + 1 }),
  ]);
  const error = members.error ?? phones.error ?? others.error;
  if (error) throw new Error("Falha ao carregar os jogadores", { cause: error });

  const phoneOf = new Map(phones.data!.map((p) => [p.user_id, p.phone]));
  const rows = members
    .data!.map((m) => ({ userId: m.user_id, role: m.role, name: m.profile.display_name, nickname: m.profile.nickname, active: m.profile.activated_at !== null }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const available = others.data!;
  const inactive = rows.filter((r) => !r.active).map((r) => r.userId);
  const invited = inactive.length ? await supabase.rpc("invited_players", { p_ids: inactive }) : null;
  if (invited?.error) throw new Error("Falha ao carregar os links", { cause: invited.error });
  const withLink = new Set(invited?.data ?? []);

  const href = (patch: { n?: number; u?: number }) => {
    const p = new URLSearchParams();
    if (search) p.set("q", search);
    const n = patch.n ?? shown;
    const u = patch.u ?? shownUsers;
    if (n > PAGE_SIZE) p.set("n", String(n));
    if (u > PAGE_SIZE) p.set("u", String(u));
    return `/peladas/${session.groupId}/jogadores?${p}`;
  };

  return (
    <>
      <TopoPagina titulo="Jogadores" voltar={{ href: `/peladas/${session.groupId}`, label: session.groupName }} />
      <Conteudo>
        <div className="flex flex-col gap-6 pb-8">
          <Secao titulo={`Na pelada (${rows.length})`}>
            <Lista>
              {rows.slice(0, shown).map((r) => (
                <li key={r.userId}>
                  <LinhaLista
                    titulo={r.name}
                    apoio={[r.role === "admin" ? "admin" : "jogador", r.active ? undefined : "sem conta", phoneOf.get(r.userId)].filter(Boolean).join(", ")}
                    estado={
                      // tirar ou remover um admin é só com o admin do sistema
                      r.userId !== session.userId && (r.role === "player" || session.isSystemAdmin) ? (
                        <MemberActions groupId={session.groupId} userId={r.userId} name={r.name} role={r.role} />
                      ) : undefined
                    }
                  />
                  {!r.active && <PlayerAdmin userId={r.userId} name={r.name} nickname={r.nickname} invited={withLink.has(r.userId)} />}
                </li>
              ))}
            </Lista>
            {rows.length > shown && (
              <div className="mt-4">
                <VerMais href={href({ n: shown + PAGE_SIZE })} />
              </div>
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
              <button type="submit" className={buttonClass("compact")}>
                Buscar
              </button>
            </Form>
            {available.length === 0 ? (
              <p className="tipo-apoio mt-3 text-texto-apoio">
                {search ? "Ninguém com esse nome fora da pelada." : "Todos os cadastrados já estão na pelada."}
              </p>
            ) : (
              <Lista>
                {available.slice(0, shownUsers).map((u) => (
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
            {available.length > shownUsers && (
              <div className="mt-4">
                <VerMais href={href({ u: shownUsers + PAGE_SIZE })} />
              </div>
            )}
          </Secao>
        </div>
      </Conteudo>
    </>
  );
}
