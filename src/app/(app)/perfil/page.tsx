import type { Metadata } from "next";
import Link from "next/link";
import { signOutAction } from "../../(auth)/actions";
import { Icone, type NomeIcone } from "@/components/icone";
import { Conteudo, MeioCampo } from "@/components/topo-campo";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Perfil" };

/** "Cezar" → "CE"; "Ana Souza" → "AS" */
function initials(name: string) {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2);
  return letters.toUpperCase();
}

export default async function ProfilePage() {
  const session = await requireUser();
  const supabase = await createClient();
  const [profile, phone] = await Promise.all([
    supabase.from("profiles").select("nickname").eq("id", session.userId).single(),
    supabase.from("profile_phones").select("phone").eq("user_id", session.userId).maybeSingle(),
  ]);
  if (profile.error || phone.error) throw new Error("Falha ao carregar o perfil", { cause: profile.error ?? phone.error });

  return (
    <>
      <div className="sobre-musgo bg-musgo pt-safe text-branco">
        <div className="mx-auto flex w-full max-w-[480px] flex-col items-start px-tela pt-6 pb-8">
          <span className="tipo-time flex size-22 items-center justify-center rounded-full bg-branco text-musgo" aria-hidden>
            {initials(session.displayName)}
          </span>
          <h1 className="tipo-abertura mt-5 break-words">{session.displayName}</h1>
          <p className="tipo-texto">{session.isAdmin ? "Admin do grupo" : "Jogador"}</p>
        </div>
        <MeioCampo />
      </div>
      <Conteudo>
        <ul className="divide-y divide-divisoria border-b border-divisoria">
          <Row href="/perfil/editar" label="Nome" value={session.displayName} />
          <Row href="/perfil/editar" label="Apelido" value={profile.data.nickname} />
          <Row href="/perfil/editar" label="Celular" value={phone.data?.phone ?? "adicionar"} />
          <Row href="/perfil/editar#senha" label="Senha" value="trocar" />
          {session.isAdmin && (
            <>
              <Row href="/perfil/regras" label="Regras do fut" icon="ajustes" admin />
              <Row href="/jogadores" label="Jogadores" icon="lista" admin />
            </>
          )}
          <li>
            <form action={signOutAction}>
              <button type="submit" className="tipo-texto flex min-h-16 w-full items-center text-texto-apoio">
                Sair
              </button>
            </form>
          </li>
        </ul>
      </Conteudo>
    </>
  );
}

function Row({ href, label, value, icon, admin }: { href: string; label: string; value?: string; icon?: NomeIcone; admin?: boolean }) {
  return (
    <li>
      <Link href={href} className="tipo-texto flex min-h-16 items-center gap-3">
        {icon && (
          <span className="text-musgo">
            <Icone nome={icon} />
          </span>
        )}
        {label}
        {value && <span className="ml-auto min-w-0 truncate text-texto-apoio">{value}</span>}
        {admin && <span className="ml-auto rounded-lg bg-divisoria px-3 py-1 text-xs">admin</span>}
      </Link>
    </li>
  );
}
