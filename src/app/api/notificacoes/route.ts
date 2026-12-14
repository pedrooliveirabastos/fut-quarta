import { sendNotifications } from "@/lib/notificacoes/enviar";

export const maxDuration = 60;

// Chamada pela tarefa agendada do banco. Aberta de propósito: não recebe nem
// devolve dados, e só dispara o que já está vencido, uma única vez.
export async function POST() {
  await sendNotifications();
  return new Response(null, { status: 204 });
}
