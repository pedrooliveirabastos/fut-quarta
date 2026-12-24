"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AvisoExistente } from "@/components/aviso-existente";
import { Avatar } from "@/components/avatar";
import { Chip } from "@/components/chip";
import { FolhaConfirmacao } from "@/components/folha-confirmacao";
import { PaginacaoRodape } from "@/components/paginacao-rodape";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { buttonClass, campoClass, cx, FormMessage } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { BUSCA_JOGADOR } from "@/lib/busca";
import { acharConflitos } from "@/lib/jogador-existente";
import { PAGE_SIZE, pageNumber } from "@/lib/paginacao";
import { NICKNAME_CHARS } from "@/lib/validation/schemas";
import { createPlayerAction, saveListAction } from "../actions";

type Person = {
  id: string;
  name: string;
  fullName: string;
  active: boolean;
  userId: string | null;
  avatarV: number | null;
  /** já jogou de goleiro em alguma partida da pelada */
  wasGoalkeeper: boolean;
};
type Athlete = Person & { present: boolean; isGoalkeeper: boolean };

// busca sem acento e sem diferenciar maiúscula
const key = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Lista de presença do dia. As marcações ficam só na tela (rascunho) e vão para o servidor
 * de uma vez, em "Pronto". A busca e a página também são da tela, para a seleção não se
 * perder ao trocar de página.
 */
export function PresenceEditor({ peladaId, backHref, athletes }: { peladaId: string; backHref: string; athletes: Athlete[] }) {
  const router = useRouter();
  const save = useAction();
  const create = useAction();
  const [people, setPeople] = useState<Person[]>(athletes);
  // quem está na lista no banco (para saber se há algo a salvar) e o rascunho atual: id → goleiro
  const [saved] = useState(() => new Map(athletes.filter((a) => a.present).map((a) => [a.id, a.isGoalkeeper])));
  const [picked, setPicked] = useState(() => new Map(saved));
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [asking, setAsking] = useState<"confirmar" | "sair" | null>(null);

  const dirty = useMemo(() => picked.size !== saved.size || [...picked].some(([id, gk]) => saved.get(id) !== gk), [picked, saved]);

  // fechar a aba ou recarregar com marcações não salvas: o navegador pergunta
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const term = key(search.trim());
  // aviso de nome/apelido repetido entre quem já está na pelada (de fora dela, o servidor recusa)
  const conflitos = useMemo(
    () => acharConflitos(name, nickname, people.map((p) => ({ id: p.id, name: p.fullName, nickname: p.name, naPelada: true }))),
    [name, nickname, people],
  );
  const filtered = useMemo(() => (term ? people.filter((p) => key(p.name).includes(term) || key(p.fullName).includes(term)) : people), [people, term]);
  const current = pageNumber(page, filtered.length, PAGE_SIZE);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Map(prev);
      if (next.has(id)) next.delete(id);
      else next.set(id, false);
      return next;
    });
  const toggleKeeper = (id: string) => setPicked((prev) => new Map(prev).set(id, !prev.get(id)));

  const count = picked.size;
  const confirmed = `${count} ${count === 1 ? "confirmado" : "confirmados"}`;

  return (
    <>
      <TopoPagina
        titulo="Quem vai?"
        voltar={{
          href: backHref,
          label: "Dia",
          // com marcações não salvas, pergunta antes de sair
          segurar: () => {
            if (!dirty) return false;
            setAsking("sair");
            return true;
          },
        }}
      >
        <p className="tipo-apoio">{confirmed}</p>
      </TopoPagina>

      <Conteudo>
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <label htmlFor="player-search" className="sr-only">
              {BUSCA_JOGADOR.label}
            </label>
            <input
              id="player-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={BUSCA_JOGADOR.placeholder}
              className={cx(campoClass, "min-w-0 border-texto-apoio")}
            />
            {term && filtered.length === 0 && <p className="tipo-apoio text-texto-apoio">Ninguém com esse nome. Crie o jogador abaixo.</p>}
          </div>

          {visible.length > 0 && (
            <section>
              <h2 className="tipo-tela mb-1">Jogadores</h2>
              <ul className="divide-y divide-divisoria">
                {visible.map((a) => {
                  const isPicked = picked.has(a.id);
                  const isKeeper = picked.get(a.id) ?? false;
                  return (
                    <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                      <div className="min-w-0 flex-1">
                        <label className="tipo-texto flex min-h-toque items-center gap-3 font-semibold">
                          <input type="checkbox" className="size-5 shrink-0 accent-musgo" checked={isPicked} onChange={() => toggle(a.id)} />
                          <Avatar userId={a.userId} version={a.avatarV} name={a.name} size="sm" />
                          <span className="break-words">{a.name}</span>
                          {a.wasGoalkeeper && (
                            <span
                              title="Já jogou de goleiro"
                              aria-label="Já jogou de goleiro"
                              className="tipo-apoio shrink-0 rounded-full border border-musgo px-2 font-semibold text-musgo"
                            >
                              GK
                            </span>
                          )}
                        </label>
                        {(a.fullName !== a.name || !a.active) && (
                          <p className="tipo-apoio pl-8 text-texto-apoio">
                            {[a.fullName !== a.name ? a.fullName : undefined, a.active ? undefined : "sem conta"].filter(Boolean).join(", ")}
                          </p>
                        )}
                      </div>
                      {isPicked && (
                        <Chip selected={isKeeper} aria-label={`${a.name} é goleiro`} onClick={() => toggleKeeper(a.id)}>
                          Goleiro
                        </Chip>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              create.run(
                async () => {
                  const result = await createPlayerAction(peladaId, name, nickname);
                  const player = result.player;
                  if (result.ok && player) {
                    // o jogador novo aparece no topo, já marcado
                    setPeople((prev) => (prev.some((p) => p.id === player.id) ? prev : [{ ...player, active: false, userId: null, avatarV: null, wasGoalkeeper: false }, ...prev]));
                    setPicked((prev) => new Map(prev).set(player.id, false));
                    setSearch("");
                    setPage(1);
                  }
                  return result;
                },
                () => {
                  setName("");
                  setNickname("");
                },
              );
            }}
          >
            <p className="tipo-apoio font-medium">Jogador novo?</p>
            <FormMessage message={create.error} />
            <label htmlFor="player-name" className="sr-only">
              Nome
            </label>
            <input
              id="player-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder="Nome"
              className={cx(campoClass, "min-w-0 border-texto-apoio")}
            />
            <div className="flex gap-2">
              <label htmlFor="player-nickname" className="sr-only">
                Apelido
              </label>
              <input
                id="player-nickname"
                value={nickname}
                onChange={(e) => setNickname(e.target.value.replace(new RegExp(`[^${NICKNAME_CHARS}]`, "g"), ""))}
                maxLength={40}
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="Apelido (sem espaço)"
                className={cx(campoClass, "min-w-0 flex-1 border-texto-apoio")}
              />
              <button type="submit" disabled={create.pending || conflitos.length > 0 || name.trim().length < 2 || nickname.length < 2} className={buttonClass("compact")}>
                Criar
              </button>
            </div>
            <AvisoExistente conflitos={conflitos} />
            <p className="tipo-apoio text-texto-apoio">Fica vinculado a esta pelada e já vem marcado na lista do dia.</p>
          </form>

          <button type="button" className={`${buttonClass("primary")} mb-8 w-full`} onClick={() => setAsking("confirmar")}>
            Pronto
          </button>
        </div>
      </Conteudo>

      <PaginacaoRodape total={filtered.length} page={current} size={PAGE_SIZE} onPage={setPage} singular="jogador" plural="jogadores" />

      <FolhaConfirmacao
        aberta={asking === "confirmar"}
        onFechar={() => setAsking(null)}
        titulo="Confirmar a lista?"
        texto={`${confirmed}. Quem tem as notificações ligadas é avisado agora.`}
      >
        <FormMessage message={save.error} />
        <button
          type="button"
          disabled={save.pending}
          className={`${buttonClass("primary")} w-full`}
          onClick={() => save.run(() => saveListAction(peladaId, [...picked].map(([athleteId, isGoalkeeper]) => ({ athleteId, isGoalkeeper }))))}
        >
          {save.pending ? "Salvando…" : "Confirmar lista"}
        </button>
        <button type="button" className={cx(buttonClass("ghost"), "w-full")} onClick={() => setAsking(null)}>
          Continuar editando
        </button>
      </FolhaConfirmacao>

      <FolhaConfirmacao
        aberta={asking === "sair"}
        onFechar={() => setAsking(null)}
        titulo="Sair sem salvar?"
        texto="As marcações desta lista ainda não foram confirmadas e serão perdidas."
      >
        <button type="button" className={`${buttonClass("primary")} w-full`} onClick={() => setAsking(null)}>
          Continuar editando
        </button>
        <button type="button" className={cx(buttonClass("ghost"), "w-full")} onClick={() => router.push(backHref)}>
          Sair sem salvar
        </button>
      </FolhaConfirmacao>
    </>
  );
}
