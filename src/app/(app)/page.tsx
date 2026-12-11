import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDayShort, today } from "@/lib/datetime";
import { buttonClass, cx } from "@/components/ui";
import { Lista } from "@/components/lista";
import { TopoPagina } from "@/components/topo-campo";

export default async function PeladasPage() {
  const session = await requireUser();
  const supabase = await createClient();

  const { data: peladas, error } = await supabase
    .from("peladas")
    .select("id, day, status")
    .eq("group_id", session.groupId)
    .order("day", { ascending: false })
    .limit(60);
  if (error) throw new Error("Falha ao carregar as peladas", { cause: error });

  const hoje = today();
  const open = peladas.filter((p) => p.status === "open"); // mais recente primeiro
  // Destaque: a próxima aberta; sem nenhuma por vir, a aberta mais recente.
  const next = open.filter((p) => p.day >= hoje).at(-1);
  const featured = next ?? open[0];
  const later = peladas.filter((p) => p.day > hoje && p.id !== featured?.id).reverse();
  const previous = peladas.filter((p) => p.day <= hoje && p.id !== featured?.id);

  return (
    <>
      <TopoPagina titulo="Peladas" />

      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-6 px-tela pt-6">
        {featured && (
          <section>
            <h2 className="tipo-apoio mb-2 text-texto-apoio">{next ? "Próxima" : "Em aberto"}</h2>
            <Link
              href={`/peladas/${featured.id}`}
              className="flex min-h-24 items-center justify-between gap-4 rounded-2xl border-2 border-musgo px-5"
            >
              <span className="tipo-tela">{formatDayShort(featured.day)}</span>
              <svg viewBox="0 0 12 20" className="h-5 w-3 text-musgo" aria-hidden>
                <path d="M2 2L10 10L2 18" fill="none" stroke="currentColor" strokeWidth="3" />
              </svg>
            </Link>
          </section>
        )}

        {later.length > 0 && <PeladaList title="Depois" peladas={later} />}
        {previous.length > 0 && <PeladaList title="Anteriores" peladas={previous} />}

        {peladas.length === 0 && (
          <p className="tipo-texto text-texto-apoio">
            Nenhuma pelada ainda.{session.isAdmin && " Crie a primeira."}
          </p>
        )}

        {session.isAdmin && (
          <Link href="/peladas/nova" className={cx(buttonClass("primary"), "mt-auto w-full shrink-0")}>
            Nova pelada
          </Link>
        )}
      </div>
    </>
  );
}

function PeladaList({ title, peladas }: { title: string; peladas: { id: string; day: string }[] }) {
  return (
    <section>
      <h2 className="tipo-apoio text-texto-apoio">{title}</h2>
      <Lista>
        {peladas.map((p) => (
          <li key={p.id}>
            <Link href={`/peladas/${p.id}`} className="tipo-texto flex min-h-16 items-center font-semibold">
              {formatDayShort(p.day)}
            </Link>
          </li>
        ))}
      </Lista>
    </section>
  );
}
