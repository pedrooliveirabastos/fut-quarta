import type { Metadata } from "next";
import { headers } from "next/headers";
import { Conteudo, TopoPagina } from "@/components/topo-campo";
import { Secao } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { ChangePasswordForm } from "../change-password-form";
import { ProfileForm } from "../profile-form";

export const metadata: Metadata = { title: "Seus dados" };

export default async function EditProfilePage() {
  const session = await requireUser();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const supabase = await createClient();
  const [profile, phone] = await Promise.all([
    supabase.from("profiles").select("nickname").eq("id", session.userId).single(),
    supabase.from("profile_phones").select("phone").eq("user_id", session.userId).maybeSingle(),
  ]);
  if (profile.error || phone.error) throw new Error("Falha ao carregar o perfil", { cause: profile.error ?? phone.error });

  return (
    <>
      <TopoPagina titulo="Seus dados" voltar={{ href: "/perfil", label: "Perfil" }}>
        <p className="tipo-apoio max-w-full truncate">{session.email}</p>
      </TopoPagina>
      <Conteudo>
        <div className="flex flex-col gap-6 pb-8">
          <Secao>
            <ProfileForm displayName={session.displayName} nickname={profile.data.nickname} phone={phone.data?.phone ?? ""} />
          </Secao>
          <Secao titulo="Trocar senha" id="senha">
            <ChangePasswordForm nonce={nonce} />
          </Secao>
        </div>
      </Conteudo>
    </>
  );
}
