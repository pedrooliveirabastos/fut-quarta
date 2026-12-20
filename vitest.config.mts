import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// O mesmo atalho "@/" do código do app, para os testes importarem como ele.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
