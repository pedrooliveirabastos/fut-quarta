import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

function sql(command: string) {
  execFileSync("docker", ["exec", "supabase_db_fut-quarta", "psql", "-U", "postgres", "-c", command]);
}

const run = Date.now();
const tag = String(run % 100000);
const password = "senhaForte123";
const playerName = `Jogador Pelada ${tag}`;

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("admin do sistema cria a pelada, vincula o jogador e marca o fut", async ({ page, browser }) => {
  test.setTimeout(120_000);
  // o banco local acumula dias de execuções anteriores
  sql("delete from public.peladas");

  const player = await (await browser.newContext()).newPage();
  await signUp(player, playerName, `jogapelada.${run}@teste.com`);
  await expect(player.getByText("Você ainda não está em nenhuma pelada.")).toBeVisible();

  const email = `pelada.${run}@teste.com`;
  await signUp(page, `Admin Pelada ${tag}`, email);
  await expect(page.getByRole("link", { name: "Nova pelada" })).toHaveCount(0);
  sql(`select private.bootstrap_admin('${email}')`);
  await page.reload();

  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  await expect(nav.getByRole("link")).toHaveText(["Peladas", "Estatísticas", "Perfil"]);

  // ---- nova pelada: já existe a padrão, então o botão não aparece mais
  await expect(page.getByRole("link", { name: "Nova pelada" })).toHaveCount(0);
  await page.goto("/peladas/nova");
  await expect(nav).toHaveCount(0); // telas de dentro não mostram as abas
  await page.getByLabel("Nome da pelada").fill(`Pelada ${tag}`);
  await page.getByRole("button", { name: "Criar pelada" }).click();
  await expect(page.getByRole("heading", { name: `Pelada ${tag}` })).toBeVisible();
  const peladaUrl = page.url();

  // ---- vincular o jogador
  await page.getByRole("link", { name: "Jogadores" }).click();
  // a tela tem duas buscas com o mesmo nome padrão: esta é a de quem já existe
  await page.locator("section", { hasText: "Adicionar jogador que já existe" }).getByLabel("Buscar jogador por nome ou apelido").fill(playerName);
  await page.getByRole("button", { name: `Adicionar ${playerName}` }).click();
  // o jogador entra na lista da pelada; as ações dele ficam na folha que a linha abre
  const row = page.getByRole("button", { name: new RegExp(playerName.replace(/ /g, "")) });
  await expect(row).toBeVisible();
  await row.click();
  await expect(page.getByRole("dialog").getByRole("button", { name: new RegExp(`^Remover `) })).toBeVisible();

  // tornar admin e tirar admin passam pela folha de confirmação do sistema, não pelo confirm() do navegador
  let nativo = 0;
  page.on("dialog", (d) => {
    nativo++;
    void d.dismiss();
  });
  const pergunta = (titulo: RegExp) => page.getByRole("dialog", { name: titulo });
  await page.getByRole("dialog").getByRole("button", { name: "Tornar admin" }).click();
  await expect(pergunta(/^Tornar .* admin\?$/)).toBeVisible();
  await pergunta(/^Tornar .* admin\?$/).getByRole("button", { name: "Cancelar" }).click();
  await expect(pergunta(/^Tornar .* admin\?$/)).toBeHidden();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Tornar admin" })).toBeVisible(); // cancelou: nada mudou

  await page.getByRole("dialog").getByRole("button", { name: "Tornar admin" }).click();
  await pergunta(/^Tornar .* admin\?$/).getByRole("button", { name: "Tornar admin" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Tirar admin" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Tirar admin" }).click();
  await expect(pergunta(/^Tirar o admin de /)).toBeVisible();
  await pergunta(/^Tirar o admin de /).getByRole("button", { name: "Tirar admin" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Tornar admin" })).toBeVisible();
  expect(nativo).toBe(0);

  await page.getByRole("dialog").getByRole("button", { name: "Fechar" }).click();

  // ---- dia de fut
  await page.goto(peladaUrl);
  await page.getByRole("link", { name: "Novo dia de fut" }).click();
  await expect(page.getByText(/^Quarta, \d{2}\/\d{2}$/)).toBeVisible(); // sugestão
  const suggested = await page.locator('input[name="day"]').inputValue();
  await page.getByRole("button", { name: "Criar dia" }).click();
  await expect(page).toHaveURL(/\/dias\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: /^Fut de \d{2}\/\d{2}$/ })).toBeVisible();

  // a próxima sugestão pula a quarta ocupada, que fica bloqueada no calendário
  await page.goto(`${peladaUrl}/novo-dia`);
  const chosen = page.locator('input[name="day"]');
  await expect(chosen).not.toHaveValue(suggested);
  const next = await chosen.inputValue();
  await page.getByRole("button", { name: /Trocar/ }).click();
  const calendar = page.getByRole("group", { name: "Calendário" });
  // volta até o mês do dia já ocupado
  const month = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
  for (let i = month(next); i > month(suggested); i--) await calendar.getByRole("button", { name: "Mês anterior" }).click();
  const busy = calendar.locator(`[data-day="${suggested}"]`);
  await expect(busy).toHaveAttribute("aria-disabled", "true");
  await busy.click({ force: true });
  await expect(chosen).toHaveValue(next);

  // um dia antigo vai para "Anteriores" (o seletor abre no mês do dia escolhido)
  for (let i = month(suggested); i > month("2026-11-25"); i--) await calendar.getByRole("button", { name: "Mês anterior" }).click();
  await calendar.locator('[data-day="2026-11-25"]').click();
  await expect(calendar).toHaveCount(0);
  await expect(page.getByText("Quarta, 25/11")).toBeVisible();
  await page.getByRole("button", { name: "Criar dia" }).click();
  await expect(page).toHaveURL(/\/dias\/[0-9a-f-]{36}$/);
  await page.goto(peladaUrl);
  await expect(page.getByRole("heading", { name: "Anteriores" })).toBeVisible();

  // ---- com duas ou mais, o admin do sistema escolhe na lista
  await page.goto("/");
  await expect(page.getByRole("link", { name: new RegExp(`Pelada ${tag}`) })).toBeVisible();

  // ---- o jogador, que só tem uma, cai direto nela: vê, mas não administra
  await player.goto("/");
  await expect(player.getByRole("heading", { name: `Pelada ${tag}` })).toBeVisible();
  await expect(player.getByRole("link", { name: /^Qua, 25\/11/ })).toBeVisible();
  await expect(player.getByRole("link", { name: "Novo dia de fut" })).toHaveCount(0);
  await expect(player.getByRole("link", { name: "Jogadores" })).toHaveCount(0);
  await player.goto(`${peladaUrl}/jogadores`);
  await expect(player).toHaveURL(/\/$/);
  for (const path of ["/peladas/nova", "/usuarios"]) {
    await player.goto(path);
    await expect(player).toHaveURL(/\/$/);
  }

  // ---- admin do sistema cria um usuário, que entra com a senha provisória
  const createdEmail = `criado.${run}@teste.com`;
  // o detalhe do usuário diz se ele é admin do sistema e de quais peladas (e o jogador comum, nada)
  await page.goto(`/usuarios?q=${encodeURIComponent(`Admin Pelada ${tag}`)}`);
  await page.getByRole("button", { name: new RegExp(`^Admin Pelada ${tag}`) }).click();
  const detalhe = page.getByRole("dialog");
  await expect(detalhe.getByText("Admin do sistema", { exact: true })).toBeVisible();
  await expect(detalhe.getByText(`Admin da pelada Pelada ${tag}`, { exact: true })).toBeVisible();
  await detalhe.getByRole("button", { name: "Fechar" }).click();
  await page.goto(`/usuarios?q=${encodeURIComponent(playerName)}`);
  await page.getByRole("button", { name: new RegExp(`^${playerName}`) }).click();
  await expect(page.getByRole("dialog").getByText("Admin", { exact: true })).toHaveCount(0);
  await page.getByRole("dialog").getByRole("button", { name: "Fechar" }).click();
  await page.goto("/usuarios");
  // a tela abre na lista; o formulário vem numa folha aberta pelo botão fixo do rodapé
  await expect(page.getByLabel("E-mail")).toHaveCount(0);
  // com um filtro aplicado, o usuário novo aparece na lista sem perder o filtro
  await page.getByLabel("Buscar jogador por nome ou apelido").fill(`Criado ${tag}`);
  await expect(page).toHaveURL(/q=/);
  await page.getByRole("button", { name: "Criar usuário" }).click();
  const folha = page.getByRole("dialog", { name: "Novo usuário" });
  await folha.getByLabel("Nome", { exact: true }).fill(`Criado ${tag}`);
  await folha.getByLabel("E-mail").fill(createdEmail);
  await folha.getByLabel("Senha provisória").fill(password);
  await folha.getByRole("button", { name: "Criar usuário" }).click();
  await expect(folha.getByText(`Usuário Criado ${tag} criado.`)).toBeVisible();
  await folha.getByRole("button", { name: "Fechar" }).click();
  await expect(page).toHaveURL(/q=/);
  await expect(page.getByLabel("Buscar jogador por nome ou apelido")).toHaveValue(`Criado ${tag}`);
  await expect(page.getByRole("button", { name: new RegExp(`^Criado ${tag}`) })).toBeVisible();

  const created = await (await browser.newContext()).newPage();
  await created.goto("/login");
  await created.getByLabel("E-mail").fill(createdEmail);
  await created.getByLabel("Senha").fill(password);
  await created.getByRole("button", { name: "Entrar" }).click();
  await expect(created.getByText("Você ainda não está em nenhuma pelada.")).toBeVisible();

  // ---- jogador novo: digitar um nome que já existe avisa antes de criar
  await page.goto(`${peladaUrl}/jogadores`);
  const nomeNovo = page.getByLabel("Nome do jogador novo");
  const apelidoNovo = page.getByLabel("Apelido do jogador novo");
  const criar = page.getByRole("button", { name: "Criar", exact: true });
  // já está na pelada: só o aviso
  await nomeNovo.fill(playerName.toLowerCase());
  await apelidoNovo.fill("ZzNovo");
  await expect(page.getByRole("status").getByText(/Já existe um jogador com esse nome.*Ele já está nesta pelada/)).toBeVisible();
  await expect(criar).toBeDisabled();
  // existe, mas fora da pelada: o aviso oferece adicionar
  await nomeNovo.fill(`Criado ${tag}`);
  await expect(page.getByRole("status").getByText(/Já existe um jogador com esse nome/)).toBeVisible();
  await expect(criar).toBeDisabled();
  await page.getByRole("button", { name: `Adicionar Criado ${tag} à pelada` }).click();
  await expect(page.getByRole("status")).toHaveCount(0);
  await expect(page.getByRole("button", { name: new RegExp(`Criado${tag.replace(/ /g, "")}|Criado ${tag}`) }).first()).toBeVisible();
  // nome livre: sem aviso e o botão volta
  await nomeNovo.fill(`Livre ${tag}`);
  await apelidoNovo.fill("ZzLivre");
  await expect(page.getByRole("status")).toHaveCount(0);
  await expect(criar).toBeEnabled();
});
