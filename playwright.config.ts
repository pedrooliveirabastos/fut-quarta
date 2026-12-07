import { defineConfig, devices } from "@playwright/test";

// E2E contra o app rodando localmente + Supabase local (npx supabase start).
// Rode o app antes (npm run build && npx next start -p 3100) ou defina E2E_BASE_URL.
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3100",
    trace: "retain-on-failure",
  },
  projects: [{ name: "mobile", use: { ...devices["Pixel 7"] } }],
});
