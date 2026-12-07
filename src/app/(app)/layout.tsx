import { requireUser } from "@/lib/auth/session";
import { BottomNav } from "./bottom-nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col">
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 pt-safe backdrop-blur">
        <div className="flex h-14 items-center justify-between px-4">
          <span className="font-bold tracking-tight">⚽ {session.groupName}</span>
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            {session.displayName}
            {session.isAdmin && (
              <span className="rounded-full bg-brand/15 px-2 py-0.5 text-xs font-semibold text-brand">
                admin
              </span>
            )}
          </span>
        </div>
      </header>

      {/* espaço extra embaixo para a barra de navegação fixa */}
      <main className="flex-1 px-4 pt-4 pb-28">{children}</main>

      <BottomNav isAdmin={session.isAdmin} />
    </div>
  );
}
