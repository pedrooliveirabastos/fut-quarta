import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopoPagina } from "@/components/topo-campo";
import { requirePeladaAdmin } from "@/lib/auth/session";
import { addDays, nextWednesday, today } from "@/lib/datetime";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/schemas";
import { NewDayForm } from "./new-day-form";

export const metadata: Metadata = { title: "Novo dia de fut" };

export default async function NewDayPage({ params }: PageProps<"/peladas/[id]/novo-dia">) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const session = await requirePeladaAdmin(id);
  const supabase = await createClient();
  const hoje = today();
  const first = nextWednesday(hoje);

  // todos os dias da pelada: o calendário marca os que já têm fut
  const { data, error } = await supabase.from("peladas").select("day").eq("group_id", session.groupId);
  if (error) throw new Error("Falha ao carregar os dias de fut", { cause: error });

  // pula as quartas que já têm fut
  const taken = new Set(data.map((p) => p.day));
  let suggested = first;
  while (taken.has(suggested)) suggested = addDays(suggested, 7);

  return (
    <>
      <TopoPagina titulo="Novo dia de fut" voltar={{ href: `/peladas/${session.groupId}`, label: session.groupName }} />
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-tela pt-6 pb-8">
        <NewDayForm groupId={session.groupId} suggested={suggested} today={hoje} taken={[...taken]} />
      </div>
    </>
  );
}
