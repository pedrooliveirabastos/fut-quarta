/** Logo oficial em SVG. Largura mínima: 96px (abaixo disso, use o ícone). */
export function Logo({ cor = "branco", className = "w-28" }: { cor?: "branco" | "musgo"; className?: string }) {
  return (
    // next/image adiciona style inline, que a CSP bloqueia.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/identidade/logo-${cor}.svg`} alt="Fut Quarta" width={590} height={225} className={`h-auto ${className}`} />
  );
}
