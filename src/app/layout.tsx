import type { Metadata, Viewport } from "next";
import { Archivo, Dela_Gothic_One } from "next/font/google";
import { headers } from "next/headers";
import { AvisoVersao } from "@/components/aviso-versao";
import "./globals.css";

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], weight: ["500", "600"] });
const dela = Dela_Gothic_One({ variable: "--font-dela", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: { default: "Fut Quarta", template: "%s · Fut Quarta" },
  description: "Partidas e estatísticas do Fut Quarta.",
  applicationName: "Fut Quarta",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Fut Quarta", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#3F5B3A", // musgo; não há tema escuro nesta versão
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Ler os headers força renderização dinâmica em todas as páginas,
  // necessária para a CSP com nonce funcionar.
  await headers();

  return (
    <html lang="pt-BR" className={`${archivo.variable} ${dela.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        {/* App instalado no iPhone: faixa musgo sob a barra de status, que tem texto branco */}
        <div aria-hidden className="fixed inset-x-0 top-0 z-20 h-[env(safe-area-inset-top)] bg-musgo" />
        {children}
        <AvisoVersao />
      </body>
    </html>
  );
}
