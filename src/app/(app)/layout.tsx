import { BottomNav } from "./bottom-nav";

// Cada tela desenha o próprio topo (logo ou "voltar").
// O login NÃO é checado aqui: uma leitura de sessão no layout trava a navegação
// até ela terminar e o loading.tsx não aparece. Quem barra é o proxy (sem sessão
// vai para /login) e cada página, que chama requireUser/requireAdmin/getPelada.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full flex-col">
      <main className="flex flex-1 flex-col">{children}</main>
      <BottomNav />
    </div>
  );
}
