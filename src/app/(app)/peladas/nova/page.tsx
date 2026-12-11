import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { addDays, nextWednesday, today } from "@/lib/datetime";
import { TopoPagina } from "@/components/topo-campo";
import { NewPeladaForm } from "./new-pelada-form";

export const metadata: Metadata = { title: "Nova pelada" };

export default async function NewPeladaPage() {
  const session = await requireAdmin();
  const supabase = await createClient();
  const first = nextWednesday(today());

  const { data, error } = await supabase
    .from("peladas")
    .select("day")
    .eq("group_id", session.groupId)
    .gte("day", first);
  if (error) throw new Error("Falha ao carregar as peladas", { cause: error });

  // pula as quartas que já têm pelada
  const taken = new Set(data.map((p) => p.day));
  let suggested = first;
  while (taken.has(suggested)) suggested = addDays(suggested, 7);

  return (
    <>
      <TopoPagina titulo="Nova pelada" voltar={{ href: "/", label: "Peladas" }} />
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-tela pt-6 pb-8">
        <NewPeladaForm suggested={suggested} />
      </div>
    </>
  );
}
