"use client";

import { useEffect, useRef, useState } from "react";
import { FolhaConfirmacao } from "@/components/folha-confirmacao";
import { buttonClass, cx } from "@/components/ui";
import { enquadrar, ZOOM_MAX, ZOOM_MIN, zoomDe, type Corte } from "@/lib/foto";

const LADO = 280; // px na tela
const ESCALA = 2; // o canvas tem o dobro, para ficar nítido em tela de densidade 2x

/** Desenha o recorte `corte` da imagem num canvas quadrado de `lado` px, com fundo branco. */
export function desenharCorte(ctx: CanvasRenderingContext2D, imagem: ImageBitmap, corte: Corte, lado: number) {
  // PNG com fundo transparente vira JPEG: fundo branco no lugar do preto
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, lado, lado);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(imagem, corte.cx - corte.side / 2, corte.cy - corte.side / 2, corte.side, corte.side, 0, 0, lado, lado);
}

/**
 * Tela de ajuste da foto: arrastar posiciona, pinça ou o controle de zoom aproxima. O círculo
 * mostra exatamente o que vira a foto. Confirmar devolve o recorte; cancelar não muda nada.
 */
export function RecortarFoto({
  imagem,
  pending,
  onConfirm,
  onCancel,
}: {
  imagem: ImageBitmap;
  pending: boolean;
  onConfirm: (corte: Corte) => void;
  onCancel: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // até a pessoa mexer vale o enquadramento inicial: o maior quadrado, centrado
  const [manual, setManual] = useState<Corte | null>(null);
  const corte = manual ?? enquadrar(imagem.width, imagem.height, 1, imagem.width / 2, imagem.height / 2);
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const distancia = useRef(0);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const lado = LADO * ESCALA;
    desenharCorte(ctx, imagem, corte, lado);
    // fora do círculo fica claro, com o contorno em musgo (cores da identidade, sem sombra)
    const musgo = getComputedStyle(document.documentElement).getPropertyValue("--musgo").trim() || "#3F5B3A";
    ctx.beginPath();
    ctx.rect(0, 0, lado, lado);
    ctx.arc(lado / 2, lado / 2, lado / 2 - 4, 0, Math.PI * 2, true);
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fill("evenodd");
    ctx.beginPath();
    ctx.arc(lado / 2, lado / 2, lado / 2 - 4, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = musgo;
    ctx.stroke();
  }, [imagem, corte]);

  const zoom = zoomDe(imagem.width, imagem.height, corte);
  const mudar = (z: number, cx: number, cy: number) => setManual(enquadrar(imagem.width, imagem.height, z, cx, cy));

  function onPointerMove(e: React.PointerEvent) {
    if (!dedos.current.has(e.pointerId)) return;
    const antes = dedos.current.get(e.pointerId)!;
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pontos = [...dedos.current.values()];
    if (pontos.length >= 2) {
      // pinça: a distância entre os dedos dá o zoom
      const d = Math.hypot(pontos[0].x - pontos[1].x, pontos[0].y - pontos[1].y);
      if (distancia.current > 0 && d > 0) mudar(zoom * (d / distancia.current), corte.cx, corte.cy);
      distancia.current = d;
      return;
    }
    // arrastar: a imagem anda junto com o dedo (o centro do recorte vai no sentido contrário)
    const porPixel = corte.side / LADO;
    mudar(zoom, corte.cx - (e.clientX - antes.x) * porPixel, corte.cy - (e.clientY - antes.y) * porPixel);
  }

  function soltar(e: React.PointerEvent) {
    dedos.current.delete(e.pointerId);
    distancia.current = 0;
  }

  return (
    <FolhaConfirmacao aberta onFechar={onCancel} titulo="Ajuste a foto" texto="Arraste para posicionar e use o zoom para aproximar. O círculo é o que vai aparecer.">
      <canvas
        ref={canvas}
        width={LADO * ESCALA}
        height={LADO * ESCALA}
        style={{ width: LADO, height: LADO, touchAction: "none" }}
        className="mx-auto max-w-full cursor-grab rounded-2xl border-2 border-divisoria active:cursor-grabbing"
        aria-label="Área de ajuste da foto: arraste para posicionar"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          distancia.current = 0;
        }}
        onPointerMove={onPointerMove}
        onPointerUp={soltar}
        onPointerCancel={soltar}
      />
      <label className="tipo-apoio flex items-center gap-3 font-semibold">
        Zoom
        <input
          type="range"
          min={ZOOM_MIN}
          max={ZOOM_MAX}
          step={0.01}
          value={zoom}
          disabled={pending}
          aria-label="Zoom da foto"
          className="min-h-toque flex-1 accent-musgo"
          onChange={(e) => mudar(Number(e.target.value), corte.cx, corte.cy)}
        />
      </label>
      <button type="button" disabled={pending} className={cx(buttonClass("primary"), "w-full")} onClick={() => onConfirm(corte)}>
        {pending ? "Enviando…" : "Usar esta foto"}
      </button>
      <button type="button" disabled={pending} className={cx(buttonClass("ghost"), "w-full")} onClick={onCancel}>
        Cancelar
      </button>
    </FolhaConfirmacao>
  );
}
