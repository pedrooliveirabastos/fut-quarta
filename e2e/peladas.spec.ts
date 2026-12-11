import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

function sql(command: string) {
  execFileSync("docker", ["exec", "supabase_db_fut-quarta", "psql", "-U", "postgres", "-c", command]);
}

const run = Date.now();
const tag = String(run % 100000);
const password = "senhaForte123";

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("admin cria pelada; jogador vê mas não cria", async ({ page, browser }) => {
  // o banco local acumula peladas de execuções anteriores
  sql("delete from public.peladas");

  const email = `pelada.${run}@teste.com`;
  await signUp(page, `Admin Pelada ${tag}`, email);
  await expect(page.getByRole("link", { name: "Nova pelada" })).toHaveCount(0);
  sql(`select private.bootstrap_admin('${email}')`);
  await page.reload();

  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  await expect(nav.getByRole("link")).toHaveText(["Peladas", "Estatísticas", "Perfil"]);

  await page.getByRole("link", { name: "Nova pelada" }).click();
  await expect(page).toHaveURL(/\/peladas\/nova$/);
  await expect(nav).toHaveCount(0); // telas de dentro não mostram as abas
  await expect(page.getByText(/^Quarta, \d{2}\/\d{2}$/)).toBeVisible(); // sugestão
  const suggested = await page.getByLabel("Trocar data").inputValue();
  await page.getByRole("button", { name: "Criar pelada" }).click();
  await expect(page).toHaveURL(/\/peladas\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: /^Pelada de \d{2}\/\d{2}$/ })).toBeVisible();

  await page.getByRole("link", { name: "Peladas" }).click();
  await expect(page.getByRole("heading", { name: "Próxima" })).toBeVisible();

  // a próxima sugestão pula a quarta ocupada; repetir a data é recusado
  await page.getByRole("link", { name: "Nova pelada" }).click();
  await expect(page.getByLabel("Trocar data")).not.toHaveValue(suggested);
  await page.getByLabel("Trocar data").fill(suggested);
  await page.getByRole("button", { name: "Criar pelada" }).click();
  await expect(page.getByText("Já existe uma pelada nesse dia.")).toBeVisible();

  // uma pelada antiga vai para "Anteriores"
  await page.getByLabel("Trocar data").fill("2026-11-25");
  await expect(page.getByText("Quarta, 25/11")).toBeVisible();
  await page.getByRole("button", { name: "Criar pelada" }).click();
  await expect(page).toHaveURL(/\/peladas\/[0-9a-f-]{36}$/);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Anteriores" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Qua, 25\/11/ })).toBeVisible();

  const player = await (await browser.newContext()).newPage();
  await signUp(player, `Jogador Pelada ${tag}`, `jogapelada.${run}@teste.com`);
  await expect(player.getByRole("link", { name: /^Qua, 25\/11/ })).toBeVisible();
  await expect(player.getByRole("link", { name: "Nova pelada" })).toHaveCount(0);
  await player.goto("/peladas/nova");
  await expect(player).toHaveURL(/\/$/);
  await player.goto("/jogadores");
  await expect(player).toHaveURL(/\/$/);
});
