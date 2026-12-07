import { renderAppIcon } from "@/lib/app-icon";

// Ícone usado pelo iPhone em "Adicionar à Tela de Início".
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return renderAppIcon(180);
}
