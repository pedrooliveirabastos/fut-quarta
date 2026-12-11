import { requireUser } from "@/lib/auth/session";
import { BottomNav } from "./bottom-nav";

// Cada tela desenha o próprio topo (logo ou "voltar").
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();

  return (
    <div className="flex min-h-dvh w-full flex-col">
      <main className="flex flex-1 flex-col">{children}</main>
      <BottomNav />
    </div>
  );
}
