"use client";

import { useEffect, useState } from "react";
import { removePushSubscriptionAction, savePushSubscriptionAction } from "@/app/(app)/perfil/notification-actions";
import { buttonClass, FormMessage } from "./ui";

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
/** Marca neste aparelho de que a pessoa desativou no Perfil: a tela inicial não convida de novo. */
const DESLIGADAS = "notificacoes-desligadas";

type Estado = "carregando" | "desativado" | "ativado" | "bloqueado" | "instalar" | "sem-suporte";

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** Inscrição deste aparelho, se houver. */
async function currentSubscription() {
  if (!supported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Ao sair da conta, este aparelho para de receber as notificações dela. */
export async function unsubscribeThisDevice() {
  try {
    // ao sair da conta a marca não vale mais: quem entrar depois recebe o convite
    localStorage.removeItem(DESLIGADAS);
    const subscription = await currentSubscription();
    if (!subscription) return;
    await removePushSubscriptionAction(subscription.endpoint);
    await subscription.unsubscribe();
  } catch (error) {
    console.error(error);
  }
}

async function detect(): Promise<Estado> {
  if (!supported()) {
    // No iPhone o push só existe no app adicionado à tela de início.
    return /iPad|iPhone|iPod/.test(navigator.userAgent) && !matchMedia("(display-mode: standalone)").matches
      ? "instalar"
      : "sem-suporte";
  }
  if (Notification.permission === "denied") return "bloqueado";
  const subscription = await currentSubscription();
  if (!subscription || Notification.permission !== "granted") return "desativado";
  // reenvia: o aparelho pode ter mudado de conta, ou o registro ter sido apagado
  await savePushSubscriptionAction(subscription.toJSON());
  return "ativado";
}

/**
 * completo: seção do Perfil, com o estado sempre visível.
 * convite: aviso na tela inicial, só para quem ainda pode ativar e não desativou.
 */
export function Notificacoes({ variant = "completo" }: { variant?: "completo" | "convite" }) {
  const [estado, setEstado] = useState<Estado>("carregando");
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string>();

  useEffect(() => {
    if (!publicKey) return;
    detect().then(setEstado, () => setEstado("sem-suporte"));
  }, []);

  async function ativar() {
    setBusy(true);
    setErro(undefined);
    try {
      // a permissão tem que ser pedida direto no toque (exigência do iPhone)
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setEstado(permission === "denied" ? "bloqueado" : "desativado");
        return;
      }
      await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: publicKey,
      });
      if (!(await savePushSubscriptionAction(subscription.toJSON()))) throw new Error("não salvou");
      localStorage.removeItem(DESLIGADAS);
      setEstado("ativado");
    } catch (error) {
      console.error(error);
      setErro("Não deu para ativar. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function desativar() {
    setBusy(true);
    await unsubscribeThisDevice();
    localStorage.setItem(DESLIGADAS, "1");
    setEstado("desativado");
    setBusy(false);
  }

  if (!publicKey || estado === "carregando") return null;
  if (variant === "convite") {
    if (estado !== "desativado" && estado !== "instalar") return null;
    if (localStorage.getItem(DESLIGADAS)) return null;
  }

  const texto = {
    desativado: "Receba no celular o aviso da votação e o lembrete antes de fechar.",
    ativado: "Ativadas neste aparelho: aviso da votação e lembrete antes de fechar.",
    bloqueado: "Bloqueadas. Libere as notificações do Fut Quarta nos ajustes do celular ou do navegador.",
    instalar: "Para receber no iPhone, toque em compartilhar, em Adicionar à Tela de Início, e abra o app por lá.",
    "sem-suporte": "Este navegador não recebe notificações.",
  }[estado];

  return (
    <section aria-label="Notificações" className="flex flex-col items-start gap-3 border-b border-divisoria py-4">
      <div>
        <h2 className="tipo-texto font-semibold">Notificações</h2>
        <p className="tipo-apoio text-texto-apoio">{texto}</p>
      </div>
      {estado === "desativado" && (
        <button type="button" onClick={ativar} disabled={busy} className={buttonClass("compact")}>
          {busy ? "Ativando…" : "Ativar notificações"}
        </button>
      )}
      {estado === "ativado" && variant === "completo" && (
        <button type="button" onClick={desativar} disabled={busy} className={buttonClass("compact")}>
          Desativar
        </button>
      )}
      <FormMessage message={erro} />
    </section>
  );
}
