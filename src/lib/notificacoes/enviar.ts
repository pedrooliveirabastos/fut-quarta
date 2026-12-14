import "server-only";
import { sendNotification, WebPushError } from "web-push";
import { claimNotifications, dropPushSubscription } from "@/lib/supabase/admin";
import { mensagem } from "./mensagem";

/**
 * Manda o que está vencido e ainda não saiu (de um dia, ou de todos). Pode ser
 * chamada quantas vezes for: o banco só entrega cada notificação uma vez.
 */
export async function sendNotifications(peladaId?: string): Promise<void> {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  // Sem as chaves não marca nada como enviado.
  if (!publicKey || !privateKey) return;

  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const vapidDetails = { subject: host ? `https://${host}` : "mailto:contato@example.com", publicKey, privateKey };

  const due = await claimNotifications(peladaId);
  await Promise.all(
    due.map(async (row) => {
      try {
        await sendNotification(
          { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          JSON.stringify(mensagem(row)),
          // o serviço de push guarda por até 2h se o celular estiver sem rede
          { vapidDetails, TTL: 2 * 60 * 60, urgency: "high", timeout: 10_000 },
        );
      } catch (error) {
        const status = error instanceof WebPushError ? error.statusCode : undefined;
        // 404/410: o aparelho desativou ou o app foi desinstalado
        if (status === 404 || status === 410) await dropPushSubscription(row.endpoint);
        else console.error("Falha ao enviar notificação:", status ?? error);
      }
    }),
  );
}
