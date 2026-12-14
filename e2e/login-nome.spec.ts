import { expect, test, type Page } from "@playwright/test";

const run = Date.now();
const tag = String(run % 100000);
const password = "senhaForte123";
const name = `João Login ${tag}`;
const email = `login.${run}@teste.com`;
const taken = "Esse nome ou apelido já existe. Escolha outro.";

async function signUp(page: Page, displayName: string, address: string) {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(displayName);
  await page.getByLabel("E-mail").fill(address);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Criar conta" }).click();
}

async function login(page: Page, identifier: string, pass = password) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Nome, apelido ou e-mail").fill(identifier);
  await page.getByLabel("Senha").fill(pass);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test("nome é único e serve para entrar, assim como o e-mail", async ({ page }) => {
  await signUp(page, name, email);
  await expect(page).toHaveURL(/\/$/);

  // mesmo nome escrito de outro jeito é recusado no cadastro
  await page.context().clearCookies();
  await signUp(page, `  joao   LOGIN ${tag} `, `outro.${run}@teste.com`);
  await expect(page.getByText(taken)).toBeVisible();

  // e no perfil de outra pessoa
  await signUp(page, `Outra Pessoa ${tag}`, `outro.${run}@teste.com`);
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/perfil/editar");
  await page.getByLabel("Nome", { exact: true }).fill(name.toUpperCase());
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Esse nome já existe. Escolha outro.")).toBeVisible();

  // entra pelo nome (sem acento e em minúsculas) e pelo e-mail
  await login(page, `joao login ${tag}`);
  await expect(page).toHaveURL(/\/$/);
  await login(page, email.toUpperCase());
  await expect(page).toHaveURL(/\/$/);

  // e pelo apelido, depois de trocado
  await page.goto("/perfil/editar");
  await page.getByLabel("Apelido").fill(`Joca ${tag}`);
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await login(page, `joca ${tag}`);
  await expect(page).toHaveURL(/\/$/);

  // senha errada e nome inexistente têm a MESMA resposta
  await login(page, name, "senhaErrada123");
  await expect(page.getByText("Usuário ou senha inválidos.")).toBeVisible();
  await login(page, `Ninguem ${tag}`);
  await expect(page.getByText("Usuário ou senha inválidos.")).toBeVisible();
});
