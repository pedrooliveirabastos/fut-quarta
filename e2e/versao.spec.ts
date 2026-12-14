import { expect, test } from "@playwright/test";

// Aviso de versão nova: simula um deploy novo trocando a resposta de /api/versao.

test("rota de versão responde sem login e sem cache", async ({ request }) => {
  const res = await request.get("/api/versao", { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-store");
  expect(typeof (await res.json()).version).toBe("string");
});

test("versão nova: avisa, deixa adiar e atualiza", async ({ page }) => {
  await page.route("**/api/versao", (route) => route.fulfill({ json: { version: "deploy-novo" } }));
  await page.goto("/login");

  const aviso = page.getByRole("dialog", { name: "Versão nova no ar" });
  await expect(aviso).toBeVisible();
  await expect(aviso).toBeFocused();

  // "Agora não" esconde; volta quando a pessoa retorna ao app
  await aviso.getByRole("button", { name: "Agora não" }).click();
  await expect(aviso).toBeHidden();
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(aviso).toBeVisible();

  // depois de atualizar, a versão aberta é a do ar: sem aviso
  await page.unroute("**/api/versao");
  await Promise.all([page.waitForEvent("load"), aviso.getByRole("button", { name: "Atualizar agora" }).click()]);
  await page.waitForTimeout(500);
  await expect(aviso).toBeHidden();
});

test("mesma versão: sem aviso", async ({ page }) => {
  await page.goto("/login");
  await page.waitForResponse("**/api/versao");
  await page.waitForTimeout(300);
  await expect(page.getByRole("dialog", { name: "Versão nova no ar" })).toBeHidden();
});
