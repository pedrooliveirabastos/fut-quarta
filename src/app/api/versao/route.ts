// Qual versão do app está no ar. O valor é gravado no build, então cada deploy
// responde a própria versão; o app aberto compara com a dele (AvisoVersao).
// Fica fora do proxy (src/proxy.ts): não precisa de login nem de CSP.
export function GET() {
  return Response.json(
    { version: process.env.NEXT_PUBLIC_APP_VERSION },
    { headers: { "Cache-Control": "no-store" } },
  );
}
