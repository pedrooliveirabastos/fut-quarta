import type { Metadata } from "next";
import { TopoPagina } from "@/components/topo-campo";
import { requireSystemAdmin } from "@/lib/auth/session";
import { NewGroupForm } from "./new-group-form";

export const metadata: Metadata = { title: "Nova pelada" };

export default async function NewGroupPage() {
  await requireSystemAdmin();
  return (
    <>
      <TopoPagina titulo="Nova pelada" voltar={{ href: "/", label: "Peladas" }} />
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-tela pt-6 pb-8">
        <NewGroupForm />
      </div>
    </>
  );
}
