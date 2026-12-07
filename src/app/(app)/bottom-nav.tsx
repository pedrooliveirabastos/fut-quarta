"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone, type NomeIcone } from "@/components/icone";

const items: { href: string; label: string; icon: NomeIcone; adminOnly?: boolean }[] = [
  { href: "/", label: "Partidas", icon: "jogos" },
  { href: "/jogadores", label: "Jogadores", icon: "lista" },
  { href: "/admin", label: "Admin", icon: "ajustes", adminOnly: true },
  { href: "/perfil", label: "Perfil", icon: "perfil" },
];

export function BottomNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const visible = items.filter((i) => !i.adminOnly || isAdmin);

  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-10 border-t border-divisoria bg-branco pb-safe">
      <ul className="mx-auto flex max-w-[480px]">
        {visible.map((item) => {
          const active = item.href === "/" ? pathname === "/" || pathname.startsWith("/partidas") : pathname.startsWith(item.href);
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
  );
}
