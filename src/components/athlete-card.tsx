import { Icone, type NomeIcone } from "./icone";

/** Card do atleta nos rankings: posição, nome, apoio e o número do critério. */
export function AthleteCard({
  position,
  name,
  detail,
  icon,
  value,
  iconLabel,
}: {
  position: number;
  name: string;
  detail: string;
  icon: NomeIcone;
  value: string | number;
  iconLabel: string;
}) {
  return (
    <div className="flex min-h-20 items-center gap-4 rounded-2xl border-2 border-divisoria px-4 py-3">
      <span className="tipo-tela w-7 shrink-0 text-musgo">{position}</span>
      <div className="min-w-0 flex-1">
        <p className="tipo-texto font-semibold break-words">{name}</p>
        <p className="tipo-apoio text-texto-apoio">{detail}</p>
      </div>
      <span className="text-musgo">
        <Icone nome={icon} />
      </span>
      <span className="tipo-tela min-w-10 text-right">
        <span className="sr-only">{iconLabel}: </span>
        {value}
      </span>
    </div>
  );
}
