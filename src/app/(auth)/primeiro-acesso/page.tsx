import type { Metadata } from "next";
import Link from "next/link";
import { TelaEntrada } from "@/components/telas-entrada";
import { buttonClass } from "@/components/ui";
import { PasteLink } from "./paste-link";

export const metadata: Metadata = { title: "Primeiro acesso" };

export default function FirstAccessPage() {
  return (
    <TelaEntrada titulo="Primeiro acesso">
      <div className="flex flex-col gap-6">
        <p className="tipo-texto">
          Quem cadastrou você na pelada gera um link de primeiro acesso. Peça o seu ao admin e abra aqui no celular.
        </p>
        <p className="tipo-apoio text-texto-apoio">O link vale por 7 dias e só abre uma vez. Nele você escolhe seu e-mail e sua senha.</p>
        <PasteLink />
        <Link href="/login" className={`${buttonClass("ghost")} w-full`}>
          Voltar para entrar
        </Link>
      </div>
    </TelaEntrada>
  );
}
