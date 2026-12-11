import "server-only";
import { headers } from "next/headers";

/**
 * Id único desta resposta do servidor: o nonce que o proxy gera a cada
 * requisição. O AutoRefresh usa para saber se a tela veio do cache de navegação.
 */
export async function renderId(): Promise<string | undefined> {
  return (await headers()).get("x-nonce") ?? undefined;
}
