import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// Jogador criado na hora (sem conta) → link de primeiro acesso → jogador ativo.

function sql(command: string) {
  execFileSync("docker", ["exec", "supabase_db_fut-quarta", "psql", "-U", "postgres", "-c", command]);
}

const run = Date.now();
const tag = String(run % 100000);
const password = "senhaForte123";
const playerPassword = "outraSenha456";
const fullName = `Fulano Novo ${tag}`;
const nickname = `FulanoNovo${tag}`;

// A lista de presença é paginada: acha o jogador pela busca antes de conferir.
async function buscar(page: Page, termo: string) {
  await page.getByLabel("Buscar jogador por nome ou apelido").fill(termo);
}

// "Pronto" abre a confirmação; só ao confirmar a lista vai para o servidor.
async function confirmarLista(page: Page) {
  await page.getByRole("button", { name: "Pronto" }).click();
  await page.getByRole("button", { name: "Confirmar lista" }).click();
}

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("jogador sem conta recebe um link, escolhe e-mail e senha e vira ativo", async ({ page, browser }) => {
  test.setTimeout(120_000);
  sql("delete from public.peladas");
  sql("delete from public.groups where slug <> 'fut-quarta'");

  const email = `ativa.admin.${run}@teste.com`;
  await signUp(page, `Admin Ativa ${tag}`, email);
  sql(`select private.bootstrap_admin('${email}')`);
  await page.reload();

  // ---- dia de fut: cria o jogador pela lista de presença
  await page.getByRole("link", { name: "Novo dia de fut" }).click();
  await page.getByRole("button", { name: "Criar dia" }).click();
  await expect(page).toHaveURL(/\/dias\/[0-9a-f-]{36}$/);
  await page.getByRole("link", { name: "Editar lista" }).click();
  await page.getByLabel("Nome", { exact: true }).fill(fullName);
  await page.getByLabel("Apelido", { exact: true }).fill(`${nickname} x_y!`); // espaço e símbolo não entram
  await expect(page.getByLabel("Apelido", { exact: true })).toHaveValue(`${nickname}xy`);
  await page.getByLabel("Apelido", { exact: true }).fill(nickname);
  await page.getByRole("button", { name: "Criar", exact: true }).click();
  await buscar(page, nickname);
  await expect(page.getByRole("checkbox", { name: new RegExp(nickname) })).toBeChecked();
  await expect(page.getByText(`${fullName}, sem conta`)).toBeVisible();

  // repetir o apelido (Joao = joao) avisa ao digitar e não deixa criar
  await page.getByLabel("Nome", { exact: true }).fill(`Outro Nome ${tag}`);
  await page.getByLabel("Apelido", { exact: true }).fill(nickname.toLowerCase());
  await expect(page.getByRole("status").getByText(/Já existe um jogador com esse apelido/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Criar", exact: true })).toBeDisabled();

  // busca por nome ou apelido
  await buscar(page, "fulano novo");
  await expect(page.getByRole("checkbox", { name: new RegExp(nickname) })).toBeVisible();
  await buscar(page, "zzzz");
  await expect(page.getByText("Ninguém com esse nome. Crie o jogador abaixo.")).toBeVisible();

  // ---- o admin gera o link na tela de jogadores da pelada
  await confirmarLista(page);
  await expect(page).toHaveURL(/\/dias\/[0-9a-f-]{36}$/);
  await page.goto("/");
  await page.getByRole("link", { name: "Jogadores" }).click();
  await expect(page).toHaveURL(/\/jogadores$/);
  await page.goto(`${page.url()}?m=${encodeURIComponent(nickname)}`); // o banco local acumula jogadores
  const row = page.getByRole("button", { name: new RegExp(nickname) });
  await expect(row).toContainText("sem conta");
  await row.click();
  const folha = page.getByRole("dialog");
  await expect(folha.getByText("Sem conta ainda")).toBeVisible();
  await folha.getByRole("button", { name: `Gerar link para ${fullName}` }).click();
  const link = folha.getByLabel(`Link de primeiro acesso de ${fullName}`);
  await expect(link).toBeVisible();
  const url = await link.inputValue();
  expect(url).toMatch(/\/primeiro-acesso\/[0-9a-f]{64}$/);

  // ---- o jogador abre o link, escolhe e-mail e senha e entra
  const player = await (await browser.newContext()).newPage();
  await player.goto("/login");
  await player.getByRole("link", { name: "Logando pela primeira vez?" }).click();
  await player.getByLabel("Já tem o link? Cole aqui").fill("link qualquer");
  await expect(player.getByRole("button", { name: "Abrir" })).toBeDisabled();
  await player.getByLabel("Já tem o link? Cole aqui").fill(`veja: ${url} obrigado`);
  await player.getByRole("button", { name: "Abrir" }).click();
  await expect(player.getByText(nickname)).toBeVisible();
  await player.getByLabel("E-mail").fill(`ativa.jogador.${run}@teste.com`);
  await player.getByLabel("Senha", { exact: true }).fill("curta");
  await player.getByLabel("Confirmar senha").fill("curta");
  await player.getByRole("button", { name: "Ativar minha conta" }).click();
  await expect(player.getByText(/pelo menos 8 caracteres/)).toBeVisible();
  await player.getByLabel("Senha", { exact: true }).fill(playerPassword);
  await player.getByLabel("Confirmar senha").fill(playerPassword);
  await player.getByRole("button", { name: "Ativar minha conta" }).click();
  await expect(player).toHaveURL(/\/$/);

  // o link só abre uma vez
  const other = await (await browser.newContext()).newPage();
  await other.goto(url);
  await expect(other.getByText(/Esse link não vale mais/)).toBeVisible();
  await other.goto("/primeiro-acesso/" + "0".repeat(64));
  await expect(other.getByText(/Esse link não vale mais/)).toBeVisible();

  // depois de ativo, entra pelo apelido
  await other.goto("/login");
  await other.getByLabel("Nome, apelido ou e-mail").fill(nickname.toLowerCase());
  await other.getByLabel("Senha").fill(playerPassword);
  await other.getByRole("button", { name: "Entrar" }).click();
  await expect(other).toHaveURL(/\/$/);

  // e o admin vê o jogador como ativo
  await page.reload();
  await expect(row).toBeVisible();
  await expect(row).not.toContainText("sem conta");
  await row.click();
  await expect(page.getByRole("dialog").getByText("Tem conta")).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("button", { name: new RegExp(`link.*${fullName}`) })).toHaveCount(0);
});

test("admin cria jogador na tela de jogadores, corrige o nome e cancela o link", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const email = `edita.admin.${run}@teste.com`;
  await signUp(page, `Admin Edita ${tag}`, email);
  sql(`select private.bootstrap_admin('${email}')`);
  await page.reload();
  await page.getByRole("link", { name: "Jogadores" }).click();
  await expect(page).toHaveURL(/\/jogadores$/);
  await page.goto(`${page.url()}?m=${tag}`); // só os jogadores desta execução (o banco local acumula)

  // ---- cria sem conta, direto na pelada
  const wrong = `Beltrano Erro ${tag}`;
  await page.getByLabel("Nome do jogador novo").fill(wrong);
  await page.getByLabel("Apelido do jogador novo").fill(`BeltranoErro${tag}`);
  await page.getByRole("button", { name: "Criar", exact: true }).click();
  await page.getByRole("button", { name: new RegExp(`BeltranoErro${tag}`) }).click();
  const folha = page.getByRole("dialog");
  await expect(folha.getByText("Sem conta ainda")).toBeVisible();

  // ---- corrige o nome e o apelido (e não deixa repetir)
  await folha.getByRole("button", { name: `Editar ${wrong}` }).click();
  await folha.getByLabel(`Nome de ${wrong}`).fill(`Admin Edita ${tag}`);
  await folha.getByRole("button", { name: "Salvar" }).click();
  await expect(folha.getByText("Esse nome já existe. Escolha outro.")).toBeVisible();
  const right = `Beltrano Certo ${tag}`;
  await folha.getByLabel(`Nome de ${wrong}`).fill(right);
  await folha.getByLabel(`Apelido de ${wrong}`).fill(`BeltranoCerto${tag}`);
  await folha.getByRole("button", { name: "Salvar" }).click();
  await expect(folha.getByRole("heading", { name: `BeltranoCerto${tag}` })).toBeVisible();
  await expect(folha.getByText(right)).toBeVisible();

  // ---- gera e cancela o link
  await folha.getByRole("button", { name: `Gerar link para ${right}` }).click();
  const url = await folha.getByLabel(`Link de primeiro acesso de ${right}`).inputValue();
  await folha.getByRole("button", { name: `Cancelar o link de ${right}` }).click();
  await expect(folha.getByRole("button", { name: `Cancelar o link de ${right}` })).toHaveCount(0);
  await expect(folha.getByRole("button", { name: `Gerar link para ${right}` })).toBeVisible();
  const other = await (await browser.newContext()).newPage();
  await other.goto(url);
  await expect(other.getByText(/Esse link não vale mais/)).toBeVisible();

  // ---- o aviso de link ativo sobrevive à recarga da página
  await folha.getByRole("button", { name: `Gerar link para ${right}` }).click();
  await expect(folha.getByLabel(`Link de primeiro acesso de ${right}`)).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: new RegExp(`BeltranoCerto${tag}`) }).click();
  await expect(page.getByRole("dialog").getByText("Já existe um link ativo. Para copiar de novo, gere outro.")).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("button", { name: `Cancelar o link de ${right}` })).toBeVisible();
});
