import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { TopoPagina } from "@/components/topo-campo";
import { requirePelada } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/schemas";
import { DiasDaPelada } from "../../dias-da-pelada";

export const metadata: Metadata = { title: "Pelada" };

/** Uma pelada, para quem tem várias. Com uma só, ela é a própria tela inicial. */
export default async function PeladaPage({ params, searchParams }: PageProps<"/peladas/[id]">) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const session = await requirePelada(id);
  const query = await searchParams;
  const supabase = await createClient();

  const { count, error } = await supabase.from("groups").select("id", { count: "exact", head: true });
  if (error) throw new Error("Falha ao carregar as peladas", { cause: error });
  if (count === 1) redirect("/");

  return (
    <>
      <TopoPagina titulo={session.groupName} menor voltar={{ href: "/", label: "Peladas" }} />

      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-6 px-tela pt-6 pb-8">
        <DiasDaPelada
          session={session}
          page={query.p}
          href={(n) => (n > 1 ? `/peladas/${session.groupId}?p=${n}` : `/peladas/${session.groupId}`)}
        />
      </div>
    </>
  );
}
