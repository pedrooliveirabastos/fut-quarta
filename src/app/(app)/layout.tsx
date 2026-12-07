import { requireUser } from "@/lib/auth/session";
import { Logo } from "@/components/logo";
import { BottomNav } from "./bottom-nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser();

  return (
    <div className="flex min-h-dvh w-full flex-col">
      <header className="sobre-musgo bg-musgo pt-safe text-branco">
        <div className="mx-auto flex w-full max-w-[480px] items-center justify-between gap-4 px-tela py-4">
          <Logo className="w-24" />
          <span className="tipo-apoio min-w-0 truncate">
            {session.displayName}
            {session.isAdmin && " · admin"}
          </span>
        </div>
      </header>

      {/* espaço extra embaixo para a barra de navegação fixa */}
      <main className="flex-1 pb-28">{children}</main>

      <BottomNav isAdmin={session.isAdmin} />
    </div>
  );
}
