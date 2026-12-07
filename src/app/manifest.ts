import type { MetadataRoute } from "next";

// Cores: musgo (id-visual/fut-quarta-idv/codigo/tokens.json).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Fut Quarta",
    short_name: "Fut Quarta",
    description: "Partidas e estatísticas do Fut Quarta.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#3F5B3A",
    theme_color: "#3F5B3A",
    lang: "pt-BR",
    icons: [
      { src: "/identidade/icone.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/identidade/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/identidade/icone-android-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
