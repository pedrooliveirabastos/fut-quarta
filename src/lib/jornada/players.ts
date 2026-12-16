import "server-only";
import { z } from "zod";
import type { createClient } from "@/lib/supabase/server";
import { displayNameSchema, nicknameSchema } from "@/lib/validation/schemas";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Failure = { ok: false; message: string };

const playerSchema = z.object({ name: displayNameSchema, nickname: nicknameSchema });

/** Nome e apelido já conferidos, ou a frase do que corrigir. */
export function parsePlayer(name: string, nickname: string): { ok: true; name: string; nickname: string } | Failure {
  const parsed = playerSchema.safeParse({ name, nickname });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Confira o nome e o apelido." };
  return { ok: true, ...parsed.data };
}

/** Traduz o erro do banco (nome ou apelido repetido, jogador que já tem conta). */
export function playerError(error: { code?: string; message: string; details?: string | null }): Failure | null {
  if (error.code === "23505") {
    // o banco diz qual dos dois repetiu; o índice único (corrida) fala o nome da coluna
    const nick = error.details === "nickname" || error.message.includes("nickname");
    return { ok: false, message: nick ? "Esse apelido já existe. Escolha outro." : "Esse nome já existe. Escolha outro." };
  }
  if (error.code === "23514") return { ok: false, message: "Esse jogador já tem conta. Ele mesmo edita o perfil." };
  if (error.code === "42501") return { ok: false, message: "Só o admin faz isso." };
  return null;
}

/** Cria o jogador (sem conta) já vinculado à pelada. Devolve o id do perfil. */
export async function createPlayer(
  supabase: Supabase,
  groupId: string,
  name: string,
  nickname: string,
): Promise<{ ok: true; userId: string } | Failure> {
  const player = parsePlayer(name, nickname);
  if (!player.ok) return player;
  const { data, error } = await supabase.rpc("create_player", {
    p_group_id: groupId,
    p_name: player.name,
    p_nickname: player.nickname,
  });
  if (error) {
    const known = playerError(error);
    if (known) return known;
    console.error("create_player falhou:", error.message);
    return { ok: false, message: "Não deu certo. Recarregue a página e tente de novo." };
  }
  return { ok: true, userId: data };
}
