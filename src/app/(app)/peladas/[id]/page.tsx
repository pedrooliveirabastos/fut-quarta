import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDayMonth } from "@/lib/datetime";
import { uuidSchema } from "@/lib/validation/schemas";
import { Conteudo, TopoPagina } from "@/components/topo-campo";

export default async function PeladaPage({ params }: PageProps<"/peladas/[id]">) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();

  await requireUser();
  const supabase = await createClient();

  // RLS garante que só membros do grupo enxergam a pelada.
  const { data: pelada, error } = await supabase.from("peladas").select("day").eq("id", id).maybeSingle();
  if (error) throw new Error("Falha ao carregar a pelada", { cause: error });
  if (!pelada) notFound();

  return (
    <>
      <TopoPagina titulo={`Pelada de ${formatDayMonth(pelada.day)}`} voltar={{ href: "/", label: "Peladas" }} />
      <Conteudo>
        <p className="tipo-texto text-texto-apoio">A presença e os times chegam na próxima etapa.</p>
      </Conteudo>
    </>
  );
}
