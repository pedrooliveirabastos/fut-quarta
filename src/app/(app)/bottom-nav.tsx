"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/", label: "Partidas", icon: "📅" },
  { href: "/jogadores", label: "Jogadores", icon: "👥" },
  { href: "/admin", label: "Admin", icon: "🛠️", adminOnly: true },
  { href: "/perfil", label: "Perfil", icon: "👤" },
];

export function BottomNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const visible = items.filter((i) => !i.adminOnly || isAdmin);

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-background/95 pb-safe backdrop-blur"
    >
      <ul className="mx-auto flex max-w-2xl">
        {visible.map((item) => {
          const active = item.href === "/" ? pathname === "/" || pathname.startsWith("/partidas") : pathname.startsWith(item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                  active ? "text-brand" : "text-muted-foreground"
                }`}
              >
                <span aria-hidden className="text-xl leading-none">{item.icon}</span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
