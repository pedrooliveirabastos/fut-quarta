"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const INTERVALO_S = 10;

/**
 * Para o admin acompanhar a votação: quantos dos que podem votar já votaram. Só números,
 * nunca quem votou em quem. O pai troca a `key` quando o servidor manda número novo. Os votos não passam pelo Realtime (cada um só lê o seu), então
 * a contagem se atualiza sozinha de tempos em tempos enquanto a tela está visível.
 */
export function ProgressoVotacao({ peladaId, inicial }: { peladaId: string; inicial: { voted: number; total: number } }) {
  const [n, setN] = useState(inicial);

  useEffect(() => {
    const supabase = createClient();
    const id = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const { data } = await supabase.rpc("voting_progress", { p_pelada_id: peladaId });
      const row = data?.[0];
      if (row) setN({ voted: row.voted, total: row.total });
    }, INTERVALO_S * 1000);
    return () => clearInterval(id);
  }, [peladaId]);

  const pct = n.total === 0 ? 0 : Math.min(100, Math.round((n.voted / n.total) * 100));
  return (
    <div className="flex flex-col gap-2" role="status" aria-live="polite">
      <p className="tipo-texto font-semibold">
        {n.voted} de {n.total} já {n.voted === 1 ? "votou" : "votaram"}
      </p>
      <div className="h-2 overflow-hidden rounded-full bg-divisoria" aria-hidden>
        <div className="h-full bg-musgo" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
