/** Enquadramento da foto: o quadrado do recorte, em pixels da imagem original. */
export type Corte = { cx: number; cy: number; side: number };

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 4;

/**
 * Calcula o quadrado do recorte para um zoom e um centro desejados. Zoom 1 mostra o maior
 * quadrado possível (o lado menor da imagem inteiro); mais zoom aproxima. O centro é ajustado
 * para o recorte nunca sair da imagem, então não aparece borda vazia.
 */
export function enquadrar(largura: number, altura: number, zoom: number, cx: number, cy: number): Corte {
  const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
  const side = Math.min(largura, altura) / z;
  const metade = side / 2;
  return {
    side,
    cx: Math.min(largura - metade, Math.max(metade, cx)),
    cy: Math.min(altura - metade, Math.max(metade, cy)),
  };
}

/** O zoom que gera esse recorte (o inverso de `enquadrar`), para o controle de zoom. */
export const zoomDe = (largura: number, altura: number, corte: Corte) => Math.min(largura, altura) / corte.side;
