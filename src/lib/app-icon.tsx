import { ImageResponse } from "next/og";

/** Ícone do app gerado em PNG (sem binários no repositório). */
export function renderAppIcon(size: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(160deg, #16a34a 0%, #0b3d1d 100%)",
          color: "#ffffff",
          fontSize: size * 0.4,
          fontWeight: 800,
          letterSpacing: -size * 0.02,
        }}
      >
        FQ
      </div>
    ),
    { width: size, height: size },
  );
}
