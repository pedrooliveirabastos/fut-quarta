import { cx } from "./ui";

/** "Cezar" → "CE"; "Ana Souza" → "AS" */
export function iniciais(name: string) {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2);
  return letters.toUpperCase();
}

// xs, sm e md usam a imagem de 96 px; lg usa a de 256 px (tela de densidade 2x)
const TAMANHOS = {
  xs: { box: "size-7", texto: "text-xs font-semibold", px: 28, arquivo: 96 },
  sm: { box: "size-10", texto: "tipo-apoio font-semibold", px: 40, arquivo: 96 },
  md: { box: "size-14", texto: "tipo-texto font-semibold", px: 56, arquivo: 96 },
  lg: { box: "size-22", texto: "tipo-time", px: 88, arquivo: 256 },
} as const;

/**
 * Foto do jogador, ou as iniciais quando ele não tem foto (ou ela ainda não chegou).
 * A foto vem de /api/avatar com a versão no endereço: só muda quando a pessoa troca, então o
 * navegador guarda a imagem e as atualizações automáticas da tela não baixam nada de novo.
 * Jogador sem conta nunca tem foto: passe `userId` vazio.
 */
export function Avatar({
  userId,
  version,
  name,
  size = "sm",
  className,
}: {
  userId?: string | null;
  version?: number | null;
  name: string;
  size?: keyof typeof TAMANHOS;
  className?: string;
}) {
  const t = TAMANHOS[size];
  return (
    <span
      className={cx("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-divisoria bg-branco text-musgo", t.box, t.texto, className)}
      aria-hidden
    >
      {iniciais(name)}
      {userId && version ? (
        // <img> simples de propósito: a foto já sai reduzida e com cache longo; o otimizador do
        // Next só somaria custo. Fica por cima das iniciais, que valem se ela não carregar.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/avatar/${userId}?t=${t.arquivo}&v=${version}`}
          alt=""
          width={t.px}
          height={t.px}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
        />
      ) : null}
    </span>
  );
}
