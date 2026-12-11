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
