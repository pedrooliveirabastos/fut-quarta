import type { NextConfig } from "next";

// Headers de segurança estáticos. A CSP (com nonce por requisição) é montada em src/proxy.ts.
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  // cacheComponents/PPR ficam DESLIGADOS de propósito: a CSP com nonce exige
  // renderização dinâmica, e todas as telas dependem da sessão do usuário.
  poweredByHeader: false,
  reactStrictMode: true,
  env: {
    // Versão do deploy, gravada no build (no navegador e no servidor). O aviso de
    // versão nova compara a do app aberto com a que está no ar (/api/versao).
    NEXT_PUBLIC_APP_VERSION: process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || "dev",
  },
  experimental: {
    // Cache de navegação no navegador: tela já visitada é reaproveitada por 30s
    // (trocar de aba e voltar sem ir ao servidor). Continua atual porque toda
    // Server Action que muda dados chama revalidatePath (que hoje limpa o cache
    // inteiro), login/logout mexem nos cookies (idem) e as telas da pelada
    // buscam de novo ao abrir (AutoRefresh).
    staleTimes: { dynamic: 30 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      // o service worker sempre atualizado
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;
