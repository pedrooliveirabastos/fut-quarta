import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/schemas";

// A foto fica num bucket privado. Esta rota entrega a imagem só a quem está logado e divide
// pelada com o dono (o RLS do Storage decide). O endereço leva a versão da foto (?v=), então a
// resposta pode ser guardada pelo navegador por muito tempo: trocar a foto muda o endereço.
// "private": o cache compartilhado (CDN) não guarda, pois a imagem depende de quem pede.
const NAO_ACHOU = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request, ctx: RouteContext<"/api/avatar/[id]">) {
  const { id } = await ctx.params;
  const t = new URL(request.url).searchParams.get("t");
  if (!uuidSchema.safeParse(id).success || (t !== "96" && t !== "256")) return NAO_ACHOU();

  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("avatares").download(`${id}/${t}.jpg`);
  if (error || !data) return NAO_ACHOU();

  return new Response(data, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
