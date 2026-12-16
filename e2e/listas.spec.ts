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
  const email = `listas.admin.${run}@teste.com`;
  await signUp(page, `Admin Listas ${tag}`, email);
  sql(`select private.bootstrap_admin('${email}')`);
  // 25 jogadores sem conta na pelada padrão (sem sobras de execuções anteriores)
  sql("delete from public.profiles where display_name like 'Paginado %'");
  sql(`insert into public.profiles (display_name, nickname)
       select 'Paginado ' || g || ' ${tag}', 'Pag' || lpad(g::text, 2, '0') || '${tag}' from generate_series(1, 25) g`);
  sql(`insert into public.group_members (group_id, user_id, role)
       select (select id from public.groups where slug = 'fut-quarta'), p.id, 'player'
       from public.profiles p where p.nickname like 'Pag%${tag}'`);
  await page.reload();

  await page.getByRole("link", { name: "Jogadores" }).click();
  await expect(page).toHaveURL(/\/jogadores$/);
  await page.goto(`${page.url()}?m=Pag`); // só os 25 desta execução ("Pag" + número + tag)
  const nav = page.getByRole("navigation", { name: "Paginação" });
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
  await page.getByRole("link", { name: "Próxima página" }).click();
  await expect(nav).toContainText("2 de 2");
  await expect(page.getByRole("button", { name: /^Pag\d+/ })).toHaveCount(5);
  await expect(nav).toContainText("25 jogadores");
});
