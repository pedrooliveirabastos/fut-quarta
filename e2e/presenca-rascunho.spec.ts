import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// Lista de presença como rascunho: marcar não chama o servidor, voltar com marcações
// pergunta antes de sair, e a lista só é gravada ao confirmar.

function sql(command: string) {
  execFileSync("docker", ["exec", "supabase_db_fut-quarta", "psql", "-U", "postgres", "-c", command]);
}

const run = Date.now();
const tag = String(run % 100000);
const nicknames = [`Rasc${tag}a`, `Rasc${tag}b`];

test("marcar não chama o servidor, voltar pergunta e só Confirmar lista grava", async ({ page }) => {
  test.setTimeout(120_000);
  sql("delete from public.peladas");
  sql("delete from public.groups where slug <> 'fut-quarta'");

  const email = `rascunho.admin.${run}@teste.com`;
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(`Admin Rascunho ${tag}`);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senhaForte123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/$/);
  sql(`select private.bootstrap_admin('${email}')`);
  await page.reload();

  await page.getByRole("link", { name: "Novo dia de fut" }).click();
  await page.getByRole("button", { name: "Criar dia" }).click();
  await expect(page).toHaveURL(/\/dias\/[0-9a-f-]{36}$/);
  const dia = page.url();
  await page.getByRole("link", { name: "Editar lista" }).click();

  // jogador novo já vem marcado
  for (const nickname of nicknames) {
    await page.getByLabel("Nome", { exact: true }).fill(`Nome ${nickname}`);
    await page.getByLabel("Apelido", { exact: true }).fill(nickname);
    await page.getByRole("button", { name: "Criar", exact: true }).click();
    await expect(page.getByRole("checkbox", { name: nickname, exact: true })).toBeChecked();
  }
  await expect(page.getByText("2 confirmados", { exact: true })).toBeVisible();

  // marcar, desmarcar e escolher goleiro: nenhuma chamada ao servidor
  await page.getByLabel("Buscar jogador por apelido ou nome").fill(nicknames[0]);
  const posts: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST") posts.push(r.url());
  });
  const box = page.getByRole("checkbox", { name: nicknames[0], exact: true });
  await box.click();
  await expect(box).not.toBeChecked();
  await box.click();
  await expect(box).toBeChecked();
  await page.getByRole("button", { name: `${nicknames[0]} é goleiro` }).click();
  await expect(page.getByRole("button", { name: `${nicknames[0]} é goleiro` })).toHaveAttribute("aria-pressed", "true");
  expect(posts).toEqual([]);

  // voltar com marcações não salvas pergunta; "Continuar editando" mantém a tela
  await page.getByRole("link", { name: "Dia" }).click();
  await expect(page.getByRole("heading", { name: "Sair sem salvar?" })).toBeVisible();
  await page.getByRole("button", { name: "Continuar editando" }).click();
  await expect(page.getByRole("heading", { name: "Sair sem salvar?" })).toBeHidden();
  await expect(page).toHaveURL(/\/presenca$/);

  // "Sair sem salvar" descarta o rascunho: o dia segue sem ninguém na lista
  await page.getByRole("link", { name: "Dia" }).click();
  await page.getByRole("button", { name: "Sair sem salvar" }).click();
  await expect(page).toHaveURL(dia);
  await expect(page.getByText("0 confirmados", { exact: true })).toBeVisible();

  // o jogador criado continua na pelada (criar é imediato), mas fora do dia: marca e confirma
  await page.getByRole("link", { name: "Editar lista" }).click();
  await page.getByLabel("Buscar jogador por apelido ou nome").fill(nicknames[1]);
  const novo = page.getByRole("checkbox", { name: nicknames[1], exact: true });
  await expect(novo).not.toBeChecked();
  await novo.click();
  await expect(novo).toBeChecked();
  await page.getByRole("button", { name: "Pronto" }).click();
  await expect(page.getByRole("heading", { name: "Confirmar a lista?" })).toBeVisible();
  await page.getByRole("button", { name: "Confirmar lista" }).click();
  await expect(page).toHaveURL(dia);
  await expect(page.getByText("1 confirmado", { exact: true })).toBeVisible();

  // sem marcações novas, voltar não pergunta nada
  await page.getByRole("link", { name: "Editar lista" }).click();
  await page.getByRole("link", { name: "Dia" }).click();
  await expect(page).toHaveURL(dia);
});
