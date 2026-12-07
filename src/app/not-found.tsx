import Link from "next/link";
import { TelaEntrada } from "@/components/telas-entrada";
import { buttonClass, cx } from "@/components/ui";

export default function NotFound() {
  return (
    <TelaEntrada titulo="Página não encontrada">
      <p className="tipo-texto mb-6">O endereço não existe ou a partida foi apagada.</p>
      <Link href="/" className={cx(buttonClass("primary"), "w-full")}>
        Voltar para o início
      </Link>
    </TelaEntrada>
  );
}
