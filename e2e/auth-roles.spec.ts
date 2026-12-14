import { expect, test, type Page } from "@playwright/test";

const run = Date.now();
const adminEmail = `admin.${run}@teste.com`;
const password = "senhaForte123";
const tag = String(run % 100000);

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Criar conta" }).click();
}

test.describe.configure({ mode: "serial" });

test("rota protegida redireciona para o login e envia CSP com nonce", async ({ page }) => {
  const cspErrors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && /Content Security Policy/i.test(m.text())) cspErrors.push(m.text());
  });

  await page.goto("/peladas/nova");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();

  const res = await page.request.get("/login");
  expect(res.headers()["content-security-policy"]).toMatch(/script-src 'self' 'nonce-/);
  expect(res.headers()["x-frame-options"]).toBe("DENY");
  expect(cspErrors).toEqual([]);
});

test("cadastro valida campos no servidor", async ({ page }) => {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill("A");
  await page.getByLabel("E-mail").fill("nao-e-email");
  await page.getByLabel("Senha").fill("123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("O nome precisa ter pelo menos 2 caracteres")).toBeVisible();
  await expect(page.getByText("E-mail inválido")).toBeVisible();
  await expect(page.getByText("A senha precisa ter pelo menos 8 caracteres")).toBeVisible();
});

test("trocar senha exige a senha atual e passa a valer no próximo login", async ({ page }) => {
  const email = `senha.${run}@teste.com`;
  await signUp(page, `Troca Senha ${tag}`, email);
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/perfil/editar");
  const newPassword = "novaSenha456";

  // senha atual errada
  await page.getByLabel("Senha atual").fill("erradaErrada1");
  await page.getByLabel("Nova senha", { exact: true }).fill(newPassword);
  await page.getByLabel("Confirmar nova senha").fill(newPassword);
  await page.getByRole("button", { name: "Trocar senha" }).click();
  await expect(page.getByText("Senha atual incorreta")).toBeVisible();

  // confirmação diferente
  await page.getByLabel("Senha atual").fill(password);
  await page.getByLabel("Nova senha", { exact: true }).fill(newPassword);
  await page.getByLabel("Confirmar nova senha").fill("outraSenha789");
  await page.getByRole("button", { name: "Trocar senha" }).click();
  await expect(page.getByText("As senhas não conferem")).toBeVisible();

  // certo
  await page.getByLabel("Senha atual").fill(password);
  await page.getByLabel("Nova senha", { exact: true }).fill(newPassword);
  await page.getByLabel("Confirmar nova senha").fill(newPassword);
  await page.getByRole("button", { name: "Trocar senha" }).click();
  await expect(page.getByText(/Senha alterada!/)).toBeVisible();

  // sai e entra com a nova; a antiga não funciona mais
  await page.goto("/perfil");
  await page.getByRole("button", { name: "Sair" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Usuário ou senha inválidos.")).toBeVisible();
  await page.getByLabel("Senha").fill(newPassword);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("e-mail duplicado é recusado", async ({ page }) => {
  await signUp(page, `Primeiro ${tag}`, adminEmail);
  await expect(page).toHaveURL(/\/$/);
  await page.context().clearCookies();
  await signUp(page, `Outro Nome ${tag}`, adminEmail);
  await expect(page.getByText("Este e-mail já está cadastrado")).toBeVisible();
});
