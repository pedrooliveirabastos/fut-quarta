import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// Promove um usuário a admin direto no Postgres local (como você fará pelo SQL Editor).
function bootstrapAdmin(email: string) {
  execFileSync("docker", [
    "exec",
    "supabase_db_fut-quarta",
    "psql",
    "-U",
    "postgres",
    "-c",
    `select private.bootstrap_admin('${email}')`,
  ]);
}

const run = Date.now();
const adminEmail = `admin.${run}@teste.com`;
const playerEmail = `jogador.${run}@teste.com`;
const password = "senhaForte123";
const tag = String(run % 100000);
const adminName = `Pedro Admin ${tag}`;
const playerName = `Ze Jogador ${tag}`;
const place = `Quadra ${tag}`;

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

  await page.goto("/admin");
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

test("admin: cadastra, vira admin, cria partida e lança a própria estatística", async ({ page }) => {
  await signUp(page, adminName, adminEmail);
  await expect(page).toHaveURL(/\/$/);
  // recém-cadastrado é jogador: sem menu de admin
  await expect(page.getByRole("link", { name: /Admin/ })).toHaveCount(0);

  bootstrapAdmin(adminEmail);
  await page.reload();
  await expect(page.getByRole("link", { name: /Admin/ })).toBeVisible();

  await page.goto("/admin");
  await page.getByLabel("Data e hora").fill("2026-12-09T20:30");
  await page.getByLabel("Local").fill(place);
  await page.getByRole("button", { name: "Criar partida" }).click();
  await expect(page).toHaveURL(/\/partidas\/[0-9a-f-]{36}$/);
  await expect(page.getByText(place)).toBeVisible();

  // admin também joga: se escala
  await page.getByRole("checkbox", { name: adminName, exact: true }).check();
  await page.getByRole("button", { name: "Salvar escalação" }).click();
  await expect(page.getByRole("heading", { name: "Minhas estatísticas" })).toBeVisible();

  await page.getByLabel("Gols").fill("2");
  await page.getByLabel("Assistências").fill("1");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Estatísticas salvas!")).toBeVisible();
});

test("trocar senha exige a senha atual e passa a valer no próximo login", async ({ page }) => {
  const email = `senha.${run}@teste.com`;
  await signUp(page, `Troca Senha ${tag}`, email);
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/perfil");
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
  await page.getByRole("button", { name: "Sair" }).click();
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
  await signUp(page, `Outro Nome ${tag}`, adminEmail);
  await expect(page.getByText("Este e-mail já está cadastrado")).toBeVisible();
});

test("jogador: não acessa admin e só lança a própria estatística", async ({ browser }) => {
  // jogador cria conta
  const playerCtx = await browser.newContext();
  const player = await playerCtx.newPage();
  await signUp(player, playerName, playerEmail);
  await expect(player).toHaveURL(/\/$/);

  await player.goto("/admin");
  await expect(player).toHaveURL(/\/$/); // barrado no servidor

  // admin escala o jogador na partida
  const adminCtx = await browser.newContext();
  const admin = await adminCtx.newPage();
  await admin.goto("/login");
  await admin.getByLabel("E-mail").fill(adminEmail);
  await admin.getByLabel("Senha").fill(password);
  await admin.getByRole("button", { name: "Entrar" }).click();
  await expect(admin).toHaveURL(/\/$/);
  await admin.getByText(place).first().click();
  await admin.waitForURL(/\/partidas\/[0-9a-f-]{36}$/);
  const matchUrl = admin.url();
  await admin.getByRole("checkbox", { name: playerName }).check();
  await admin.getByRole("button", { name: "Salvar escalação" }).click();
  await expect(admin.getByRole("cell", { name: playerName })).toBeVisible();

  // jogador lança a dele
  await player.goto(matchUrl);
  await expect(player.getByRole("heading", { name: "Escalar jogadores" })).toHaveCount(0);
  await player.getByLabel("Gols").fill("3");
  await player.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(player.getByText("Estatísticas salvas!")).toBeVisible();

  // admin encerra a partida => jogador não edita mais
  await admin.reload();
  await admin.getByRole("button", { name: /Encerrar partida/ }).click();
  await expect(admin.getByRole("button", { name: "Reabrir partida" })).toBeVisible();
  await player.reload();
  await expect(player.getByText("Partida encerrada — estatísticas travadas.")).toBeVisible();

  // ranking em Jogadores
  await player.goto("/jogadores");
  await expect(
    player.getByRole("listitem").filter({ hasText: playerName }).getByText("3 gols · 0 assist."),
  ).toBeVisible();

  await playerCtx.close();
  await adminCtx.close();
});
