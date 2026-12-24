import type { CSSProperties } from "react";
import { corDoTime, lerCores, MAX_TIMES } from "@/lib/jornada/cores";
import { createClient } from "@/lib/supabase/server";
import { CoresDoDia } from "./cores-do-dia";

/**
 * Cores dos times do dia: vira uma variável CSS por time, que o <Colete> lê em qualquer tela
 * do dia (jogo, resumo, montagem), sem precisar passar a cor de componente em componente.
 */
export default async function DiaLayout({ children, params }: LayoutProps<"/dias/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  // id inválido ou sem acesso: sem cores aqui; a página do dia trata o erro
  const { data } = await supabase.from("peladas").select("team_colors").eq("id", id).maybeSingle();
  const cores = lerCores(data?.team_colors);
  const vars = Object.fromEntries(Array.from({ length: MAX_TIMES }, (_, i) => [`--colete-${i + 1}`, corDoTime(cores, i + 1).hex]));

  // display: contents: o wrapper não entra no layout, só passa as variáveis adiante
  return (
    <div style={{ display: "contents", ...vars } as CSSProperties}>
      <CoresDoDia cores={cores}>{children}</CoresDoDia>
    </div>
  );
}
