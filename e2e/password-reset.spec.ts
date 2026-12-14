import { expect, test, type Page } from "@playwright/test";

// Usa o Mailpit do Supabase local para ler o e-mail de redefinição.
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

async function latestEmailHtml(to: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
    const data = (await res.json()) as { messages?: { ID: string }[] };
    if (data.messages?.length) {
      const msg = await fetch(`${MAILPIT}/api/v1/message/${data.messages[0].ID}`);
      return ((await msg.json()) as { HTML: string }).HTML;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Nenhum e-mail para ${to}`);
}

function extractResetPath(html: string): string {
  const href = html.match(/href="([^"]*\/redefinir-senha\?token_hash=[^"]+)"/)?.[1];
  if (!href) throw new Error("Link de redefinição não encontrado no e-mail");
  const url = new URL(href.replaceAll("&amp;", "&"));
  return `${url.pathname}${url.search}`;
}

const run = Date.now();
const email = `reset.${run}@teste.com`;
const oldPassword = "senhaAntiga123";
const newPassword = "senhaNova456";

async function login(page: Page, pass: string) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(pass);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test("esqueci minha senha: e-mail com link, nova senha e login", async ({ page }) => {
  // cria a conta e sai
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(`Reset ${run % 100000}`);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(oldPassword);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/perfil");
  await page.getByRole("button", { name: "Sair" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/login$/);

  // pede o link (o login não mostra o atalho enquanto não houver SMTP em produção)
  await expect(page.getByRole("link", { name: "Esqueci minha senha" })).toHaveCount(0);
  await page.goto("/esqueci-senha");
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByText(/Se existir uma conta com esse e-mail/)).toBeVisible();

  // e-mail inexistente recebe a MESMA resposta (não revela contas)
  await page.goto("/esqueci-senha");
  await page.getByLabel("E-mail").fill(`naoexiste.${run}@teste.com`);
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByText(/Se existir uma conta com esse e-mail/)).toBeVisible();

  const resetPath = extractResetPath(await latestEmailHtml(email));

  // senha fraca é recusada ANTES de consumir o token
  await page.goto(resetPath);
  await page.getByLabel("Nova senha", { exact: true }).fill("fraca");
  await page.getByLabel("Confirmar nova senha").fill("fraca");
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.getByText("A senha precisa ter pelo menos 8 caracteres")).toBeVisible();

  // senha válida => entra logado
  await page.getByLabel("Nova senha", { exact: true }).fill(newPassword);
  await page.getByLabel("Confirmar nova senha").fill(newPassword);
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page).toHaveURL(/\/$/);

  // o mesmo link não funciona de novo
  await page.goto(resetPath);
  await page.getByLabel("Nova senha", { exact: true }).fill("outraSenha789");
  await page.getByLabel("Confirmar nova senha").fill("outraSenha789");
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.getByText(/Link inválido ou expirado/)).toBeVisible();

  // senha antiga não entra; nova entra
  await page.context().clearCookies();
  await login(page, oldPassword);
  await expect(page.getByText("Usuário ou senha inválidos.")).toBeVisible();
  await login(page, newPassword);
  await expect(page).toHaveURL(/\/$/);
});
