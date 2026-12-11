import type { Metadata } from "next";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { requireAdmin } from "@/lib/auth/session";
import { getRules } from "@/lib/jornada/data";
import { RulesForm } from "./rules-form";

export const metadata: Metadata = { title: "Regras do fut" };

export default async function RulesPage() {
  const session = await requireAdmin();
  const rules = await getRules(session.groupId);
  return (
    <>
      <TopoPagina titulo="Regras do fut" voltar={{ href: "/perfil", label: "Perfil" }} />
      <Conteudo>
        <div className="flex flex-col pb-8">
          <RulesForm initial={rules} />
        </div>
      </Conteudo>
    </>
  );
}
