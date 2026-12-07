import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

function sql(command: string) {
  execFileSync("docker", ["exec", "supabase_db_fut-quarta", "psql", "-U", "postgres", "-c", command]);
}

const run = Date.now();
const password = "senhaForte123";
const tag = String(run % 100000);

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("fora do grupo: vê o aviso (sem loop de redirecionamento) e consegue sair", async ({ page }) => {
  const email = `fora.${run}@teste.com`;
  await signUp(page, `Fora Grupo ${tag}`, email);
  sql(`delete from public.group_members where user_id = (select id from auth.users where email = '${email}')`);

  await page.goto("/");
  await expect(page).toHaveURL(/\/sem-grupo$/);
  await expect(page.getByRole("heading", { name: "Você não está no grupo" })).toBeVisible();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("escalação: confirma antes de apagar estatística e não desfaz o outro admin", async ({ browser }) => {
  const email = `escala.${run}@teste.com`;
  const admin = `Escala Admin ${tag}`;
  const other = `Escala Extra ${tag}`;

  const otherPage = await (await browser.newContext()).newPage();
  await signUp(otherPage, other, `extra.${run}@teste.com`);

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await signUp(page, admin, email);
  sql(`select private.bootstrap_admin('${email}')`);

  await page.goto("/admin");
  await page.getByLabel("Data e hora").fill("2026-12-16T20:30");
  await page.getByLabel("Local").fill(`Arena ${tag}`);
  await page.getByRole("button", { name: "Criar partida" }).click();
  await expect(page).toHaveURL(/\/partidas\/[0-9a-f-]{36}$/);

  // segunda aba aberta ANTES de qualquer escalação (como outro admin)
  const stale = await context.newPage();
  await stale.goto(page.url());

  const mine = page.getByRole("checkbox", { name: admin, exact: true });
  await mine.check();
  await page.getByRole("button", { name: "Salvar escalação" }).click();
  await expect(page.getByText("Escalação salva!")).toBeVisible();
  await expect(mine).toBeChecked();

  // a aba desatualizada marca outra pessoa: soma, não remove quem já estava
  await stale.getByRole("checkbox", { name: other, exact: true }).check();
  await stale.getByRole("button", { name: "Salvar escalação" }).click();
  await expect(stale.getByRole("cell", { name: admin })).toBeVisible();
  await expect(stale.getByRole("cell", { name: other })).toBeVisible();

  await page.reload();
  await page.getByLabel("Gols").fill("2");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Estatísticas salvas!")).toBeVisible();

  // desmarcar quem tem estatística pede confirmação
  await mine.uncheck();
  await page.getByRole("button", { name: "Salvar escalação" }).click();
  await expect(page.getByText(`${admin}: 2 gols · 0 assist.`)).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(mine).toBeChecked();
  await expect(page.getByRole("cell", { name: admin })).toBeVisible();

  await mine.uncheck();
  await page.getByRole("button", { name: "Salvar escalação" }).click();
  await page.getByRole("button", { name: "Apagar e salvar" }).click();
  await expect(page.getByText("Escalação salva!")).toBeVisible();
  await expect(page.getByRole("cell", { name: admin })).toHaveCount(0);
  await expect(page.getByRole("cell", { name: other })).toBeVisible();

  await page.getByRole("button", { name: "Encerrar partida" }).click();
  await expect(page.getByText("Partida encerrada.")).toBeVisible();

});
