import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// Topo fixo com o voltar, linhas compactas que abrem a folha e paginação fixa no rodapé.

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

test("lista de jogadores: topo fixo, folha de detalhes e paginação com o total", async ({ page }) => {
  test.setTimeout(120_000);
  // só a pelada padrão: é com ela que a tela inicial mostra o atalho Jogadores
  sql("delete from public.groups where slug <> 'fut-quarta'");
  const email = `listas.admin.${run}@teste.com`;
  await signUp(page, `Admin Listas ${tag}`, email);
  sql(`select private.bootstrap_admin('${email}')`);
  // 25 jogadores sem conta na pelada padrão (sem sobras de execuções anteriores)
  sql("delete from public.profiles where display_name like 'Paginado %' or display_name like 'Entrar %'");
  sql(`insert into public.profiles (display_name, nickname)
       select 'Paginado ' || g || ' ${tag}', 'Pag' || lpad(g::text, 2, '0') || '${tag}' from generate_series(1, 25) g`);
  sql(`insert into public.group_members (group_id, user_id, role)
       select (select id from public.groups where slug = 'fut-quarta'), p.id, 'player'
       from public.profiles p where p.nickname like 'Pag%${tag}'`);
  // 25 jogadores que existem mas ainda não estão na pelada (a lista "Adicionar jogador que já existe")
  sql(`insert into public.profiles (display_name, nickname)
       select 'Entrar ' || g || ' ${tag}', 'Ent' || lpad(g::text, 2, '0') || '${tag}' from generate_series(1, 25) g`);
  await page.reload();

  await page.getByRole("link", { name: "Jogadores" }).click();
  await expect(page).toHaveURL(/\/jogadores$/);
  await page.goto(`${page.url()}?m=Pag`); // só os 25 desta execução ("Pag" + número + tag)
  const nav = page.getByRole("navigation", { name: "Paginação", exact: true });
  await expect(nav).toContainText("25 jogadores");
  await expect(nav).toContainText("1 de 2");
  await expect(page.getByRole("button", { name: /^Pag\d+/ })).toHaveCount(20);

  // o topo e o rodapé ficam no lugar quando a lista rola
  const header = page.locator("header");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
  expect((await header.boundingBox())?.y).toBe(0);
  await expect(header.getByRole("link")).toBeInViewport(); // o botão de voltar também fica
  const viewport = page.viewportSize()!;
  const bar = await nav.boundingBox();
  expect(Math.round(bar!.y + bar!.height)).toBe(viewport.height);

  // a folha com os detalhes abre pela linha
  await page.getByRole("button", { name: new RegExp(`^Pag01${tag}`) }).click();
  const folha = page.getByRole("dialog");
  await expect(folha.getByRole("heading", { name: `Pag01${tag}` })).toBeVisible();
  await expect(folha.getByText("Sem conta ainda")).toBeVisible();
  await expect(folha.getByRole("button", { name: /Gerar link/ })).toBeVisible();
  await folha.getByRole("button", { name: "Fechar" }).click();
  await expect(folha).toBeHidden();

  // próxima página
  await page.evaluate(() => window.scrollTo(0, 0));
  await nav.getByRole("link", { name: "Próxima página" }).click();
  await expect(nav).toContainText("2 de 2");
  await expect(page.getByRole("button", { name: /^Pag\d+/ })).toHaveCount(5);
  await expect(nav).toContainText("25 jogadores");

  // a lista de quem pode entrar tem a própria paginação, com o total, logo abaixo dela
  await page.goto(`${page.url().split("?")[0]}?q=Entrar`);
  const entrar = page.getByRole("navigation", { name: "Paginação de quem pode entrar" });
  await expect(entrar).toContainText("25 jogadores");
  await expect(entrar).toContainText("1 de 3");
  await expect(page.getByRole("button", { name: /^Adicionar Entrar/ })).toHaveCount(10);
  await entrar.getByRole("link", { name: "Próxima página" }).click();
  await expect(entrar).toContainText("2 de 3");
  await expect(page.getByRole("button", { name: /^Adicionar Entrar/ })).toHaveCount(10);

  // Usuários (admin do sistema): rodapé fixo com o total e busca por nome ou apelido
  await page.goto("/usuarios");
  await expect(nav).toContainText("jogadores");
  await page.getByLabel("Buscar usuário por nome ou apelido").fill("paginado");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(nav).toContainText("25 jogadores");
  await expect(nav).toContainText("1 de 2");
  await page.getByLabel("Buscar usuário por nome ou apelido").fill("zzzz");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.getByText("Ninguém com esse nome.")).toBeVisible();
  await expect(nav).toContainText("0 jogadores");
});
