import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

// Foto de perfil: escolher, ajustar o enquadramento, enviar, ver, trocar e remover.

const run = Date.now();
const name = `Foto ${String(run % 100000)}`;

test("jogador coloca a foto, ajusta o enquadramento e remove", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(name);
  await page.getByLabel("E-mail").fill(`foto.${run}@teste.com`);
  await page.getByLabel("Senha").fill("senhaForte123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/$/);

  // imagem de teste gerada no navegador: metade vermelha, metade azul
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 800;
    c.height = 500;
    const x = c.getContext("2d")!;
    x.fillStyle = "#dc3c3c";
    x.fillRect(0, 0, 400, 500);
    x.fillStyle = "#3c3cdc";
    x.fillRect(400, 0, 400, 500);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  });
  const file = path.join(os.tmpdir(), `foto-teste-${run}.jpg`);
  fs.writeFileSync(file, Buffer.from(b64, "base64"));

  await page.goto("/perfil");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Adicionar foto" })).toBeVisible();
  await page.getByLabel("Escolher foto de perfil").setInputFiles(file);

  // tela de ajuste: arrastar, zoom e cancelar sem trocar nada
  await expect(page.getByRole("heading", { name: "Ajuste a foto" })).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("heading", { name: "Ajuste a foto" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Adicionar foto" })).toBeVisible();

  await page.getByLabel("Escolher foto de perfil").setInputFiles(file);
  const area = page.getByLabel(/Área de ajuste/);
  const box = (await area.boundingBox())!;
  await page.mouse.move(box.x + 140, box.y + 140);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, box.y + 140, { steps: 6 });
  await page.mouse.up();
  await page.getByLabel("Zoom da foto").fill("2");
  await page.getByRole("button", { name: "Usar esta foto" }).click();

  // a foto aparece (pela rota do app, com a versão no endereço) e as ações mudam
  await expect(page.getByRole("button", { name: "Trocar foto" })).toBeVisible();
  const img = page.locator('img[src^="/api/avatar/"]').first();
  await expect(img).toHaveAttribute("src", /\?t=256&v=1$/);
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);

  // trocar sobe a versão: o endereço muda e o navegador baixa a nova
  await page.getByLabel("Escolher foto de perfil").setInputFiles(file);
  await page.getByRole("button", { name: "Usar esta foto" }).click();
  await expect(page.locator('img[src$="&v=2"]').first()).toBeVisible();

  // sem login, a imagem não é entregue
  const src = (await page.locator('img[src^="/api/avatar/"]').first().getAttribute("src"))!;
  const anon = await (await page.context().browser()!.newContext()).request.get(src, { maxRedirects: 0 });
  expect([307, 308, 401, 404]).toContain(anon.status());

  await page.getByRole("button", { name: "Remover foto" }).click();
  await expect(page.getByRole("button", { name: "Adicionar foto" })).toBeVisible();
  await expect(page.locator('img[src^="/api/avatar/"]')).toHaveCount(0);
  fs.rmSync(file, { force: true });
});
