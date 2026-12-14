import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { requirePeladaAdmin } from "@/lib/auth/session";
import { getRules } from "@/lib/jornada/data";
import { uuidSchema } from "@/lib/validation/schemas";
import { saveRulesAction } from "../../../actions";
import { RulesForm } from "./rules-form";

export const metadata: Metadata = { title: "Regras do fut" };

export default async function RulesPage({ params }: PageProps<"/peladas/[id]/regras">) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const session = await requirePeladaAdmin(id);
  const rules = await getRules(session.groupId);
  return (
    <>
      <TopoPagina titulo="Regras do fut" voltar={{ href: `/peladas/${session.groupId}`, label: session.groupName }} />
      <Conteudo>
        <div className="flex flex-col pb-8">
          <RulesForm
            initial={rules}
            save={saveRulesAction.bind(null, session.groupId)}
            note="É o modelo para os próximos dias. Cada dia ainda pode ser ajustado antes de começar."
          />
        </div>
      </Conteudo>
    </>
  );
}
