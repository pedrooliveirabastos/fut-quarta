"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone, type NomeIcone } from "@/components/icone";

const items: { href: string; label: string; icon: NomeIcone; match: (path: string) => boolean }[] = [
  { href: "/", label: "Peladas", icon: "jogos", match: (p) => p === "/" },
  { href: "/estatisticas", label: "Estatísticas", icon: "vitoria", match: (p) => p.startsWith("/estatisticas") },
  { href: "/perfil", label: "Perfil", icon: "perfil", match: (p) => p.startsWith("/perfil") },
];

export function BottomNav() {
  const pathname = usePathname();
  // telas de dentro (pelada, atleta, edição) não mostram as abas
  if (/^\/(peladas|dias|estatisticas|perfil)\/./.test(pathname) || pathname === "/usuarios") return null;

  return (
    <>
      {/* reserva o espaço da barra fixa para o conteúdo não ficar escondido */}
      <div className="h-24" aria-hidden />
      <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-10 border-t border-divisoria bg-branco pb-safe">
        <ul className="mx-auto flex max-w-[480px]">
          {items.map((item) => {
            const active = item.match(pathname);
            return (
              <li key={item.href} className="flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 border-t-[3px] text-xs ${
                    active ? "border-musgo font-semibold text-musgo" : "border-transparent text-texto-apoio"
                  }`}
                >
                  <span className="text-musgo">
                    <Icone nome={item.icon} />
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
