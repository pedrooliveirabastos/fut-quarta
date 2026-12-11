"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Com o Realtime ligado, o polling vira só uma rede de segurança (e mantém a
// sessão renovada pelo proxy).
const FALLBACK_SECONDS = 60;

// Cada resposta do servidor traz um renderId novo (o nonce da requisição). Se a
// tela montar com um renderId já visto, ela veio do cache de navegação
// (staleTimes) e pode estar até 30s atrasada.
const seenRenders = new Set<string>();

/**
 * Quem só acompanha vê a pelada atualizar sozinha. O banco avisa pelo Realtime
 * quando algo muda e a tela recarrega na hora. Se o Realtime cair, volta a
 * consultar a cada `seconds`.
 */
export function AutoRefresh({
  peladaId,
  renderId,
  seconds = 5,
}: {
  peladaId: string;
  /** Id único da resposta do servidor que desenhou a tela (ver renderId()). */
  renderId?: string;
  seconds?: number;
}) {
  const router = useRouter();
  const [live, setLive] = useState(false);

  // Tela vinda do cache: o Realtime só avisa o que muda daqui para frente, então
  // busca o estado atual. Tela recém-chegada do servidor não repete a chamada.
  useEffect(() => {
    if (!renderId) return;
    if (seenRenders.has(renderId)) router.refresh();
    else seenRenders.add(renderId);
  }, [renderId, router]);

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let cancelled = false;
    // um gol mexe em mais de uma tabela: junta a rajada num refresh só
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 300);
    };
    const byPelada = `pelada_id=eq.${peladaId}`;

    (async () => {
      // O token do usuário tem que chegar ao Realtime ANTES de assinar: sem ele o
      // canal entra como anônimo, o banco recusa os filtros e nada chega.
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (cancelled || !token) return; // sem sessão no navegador: fica no polling
      await supabase.realtime.setAuth(token);
      if (cancelled) return;

      channel = supabase
        .channel(`pelada:${peladaId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "peladas", filter: `id=eq.${peladaId}` }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "pelada_players", filter: byPelada }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "games", filter: byPelada }, refresh)
        // sem coluna da pelada nestas duas: o RLS já limita ao grupo
        .on("postgres_changes", { event: "*", schema: "public", table: "game_events" }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "game_players" }, refresh)
        .subscribe((status) => setLive(status === "SUBSCRIBED"));
    })();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      setLive(false);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [peladaId, router]);

  useEffect(() => {
    const id = setInterval(
      () => {
        if (document.visibilityState === "visible") router.refresh();
      },
      (live ? FALLBACK_SECONDS : seconds) * 1000,
    );
    return () => clearInterval(id);
  }, [router, seconds, live]);

  // Celular desbloqueado ou app trazido de volta: o que mudou enquanto a
  // conexão estava parada não chegou pelo Realtime, então atualiza na hora.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

  return null;
}
