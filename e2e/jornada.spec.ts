import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// Percorre uma pelada inteira: presença, sorteio, jogo ao vivo, resumo,
// votação, estatísticas e perfil.

function sql(command: string) {
  execFileSync("docker", ["exec", "supabase_db_fut-quarta", "psql", "-U", "postgres", "-c", command]);
}

const run = Date.now();
const tag = String(run % 100000);
const password = "senhaForte123";
const adminName = `Capitao${tag}`;
const playerName = `Boleiro${tag}`;
// jogadores criados na hora (sem conta): o apelido é o que aparece nas listas
const guests = [`VisitaUm${tag}`, `VisitaDois${tag}`, `VisitaTres${tag}`];

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("uma pelada do começo ao fim", async ({ page, browser }) => {
  test.setTimeout(180_000);
  // o banco local acumula dados de execuções anteriores
  sql("delete from public.peladas");
  sql("delete from public.group_rules");
  // só a pelada padrão: é com ela que a tela inicial mostra os dias direto
  sql("delete from public.groups where slug <> 'fut-quarta'");

  const player = await (await browser.newContext()).newPage();
  await signUp(player, playerName, `boleiro.${run}@teste.com`);

  const email = `capitao.${run}@teste.com`;
  await signUp(page, adminName, email);
  sql(`select private.bootstrap_admin('${email}')`);
  await page.reload();

  // vincula o jogador à pelada padrão e marca o dia
  await expect(page.getByRole("heading", { name: "Fut de Quarta" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Novo dia de fut" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Nova pelada" })).toHaveCount(0);
  await page.getByRole("link", { name: "Jogadores" }).click();
  await expect(page).toHaveURL(/\/jogadores$/);
  const grupoUrl = page.url().replace(/\/jogadores$/, "");
  // a tela tem duas buscas com o mesmo nome padrão: esta é a de quem já existe
  const adicionar = page.locator("section", { hasText: "Adicionar jogador que já existe" });
  await adicionar.getByLabel("Buscar jogador por nome ou apelido").fill(playerName);
  await page.getByRole("button", { name: `Adicionar ${playerName}` }).click();
  await expect(adicionar.getByLabel("Buscar jogador por nome ou apelido")).toBeVisible();
  await expect(page.getByRole("button", { name: `Adicionar ${playerName}` })).toHaveCount(0);
  await page.goto(grupoUrl);
  await page.getByRole("link", { name: "Novo dia de fut" }).click();
  await page.getByRole("button", { name: "Criar dia" }).click();
  await expect(page).toHaveURL(/\/dias\/[0-9a-f-]{36}$/);
  const peladaUrl = page.url();

  // ---- presença (lista paginada: acha cada jogador pela busca)
  const buscar = async (termo: string) => {
    await page.getByLabel("Buscar jogador por nome ou apelido").fill(termo);
  };
  await page.getByRole("link", { name: "Editar lista" }).click();
  for (const name of [adminName, playerName]) {
    await buscar(name);
    const box = page.getByRole("checkbox", { name, exact: true });
    await box.click();
    await expect(box).toBeChecked();
  }
  for (const guest of guests) {
    await page.getByLabel("Nome", { exact: true }).fill(`Nome ${guest}`);
    await page.getByLabel("Apelido", { exact: true }).fill(guest);
    await page.getByRole("button", { name: "Criar", exact: true }).click();
    await buscar(guest);
    await expect(page.getByRole("checkbox", { name: guest, exact: true })).toBeChecked();
  }
  await buscar(guests[2]);
  await page.getByRole("button", { name: `${guests[2]} é goleiro` }).click();
  await expect(page.getByRole("button", { name: `${guests[2]} é goleiro` })).toHaveAttribute("aria-pressed", "true");
  // as marcações só vão para o servidor ao confirmar a lista
  await page.getByRole("button", { name: "Pronto" }).click();
  await page.getByRole("button", { name: "Confirmar lista" }).click();
  await expect(page).toHaveURL(/\/dias\/[0-9a-f-]{36}$/);
  await expect(page.getByText("5 confirmados", { exact: true })).toBeVisible();

  // ---- regras do dia: salvar volta para o dia e a frase das regras já vem atualizada
  await page.getByRole("link", { name: "Ajustar" }).click();
  await expect(page.getByRole("heading", { name: "Regras do dia" })).toBeVisible();
  await page.getByRole("button", { name: "Aumentar Duração", exact: true }).click();
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page).toHaveURL(/\/dias\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Regras do dia" })).toBeVisible();
  await expect(page.getByText(/^11 min, 2 gols/)).toBeVisible();

  // ---- times: começa sem times é recusado; depois sorteia 2
  await page.getByRole("button", { name: "Começar" }).click();
  await expect(page.getByText("Monte os times antes de começar")).toBeVisible();
  await page.getByRole("button", { name: "Diminuir número de times" }).click();
  await expect(page.getByRole("group", { name: "número de times" }).locator("output")).toHaveText("2");
  await page.getByRole("button", { name: "Sortear times" }).click();
  await expect(page.getByRole("button", { name: "Sortear de novo" })).toBeVisible();

  // posições fixas para o resto do teste
  await page.getByRole("tab", { name: "Na mão" }).click();
  for (const [name, team] of [
    [adminName, 1],
    [guests[0], 1],
    [playerName, 2],
    [guests[1], 2],
  ] as const) {
    // toca no jogador e depois no time; quem já está no time certo fica como está
    const inTeam = page.getByRole("region", { name: `Time ${team}` }).getByRole("button", { name: new RegExp(`^${name}`) });
    if ((await inTeam.count()) === 0) {
      // só dentro do quadro de times: a seção de goleiros e a de tiers também têm botões com o nome
      const board = page.getByRole("region", { name: /^(Sem time|Time \d)$/ });
      await board.getByRole("button", { name: new RegExp(`^${name}`), pressed: false }).first().click();
      await page.getByRole("button", { name: `Colocar ${name} no Time ${team}` }).click();
    }
    await expect(inTeam).toBeVisible();
  }

  // ---- montagem: com um jogador escolhido, tocar em outro (de outro time) troca os dois
  const quadro = page.getByRole("region", { name: /^(Sem time|Time \d)$/ });
  const emTime = (team: number, name: string) => page.getByRole("region", { name: `Time ${team}` }).getByRole("button", { name: new RegExp(`^${name}`) });
  await quadro.getByRole("button", { name: new RegExp(`^${adminName}`) }).first().click();
  await quadro.getByRole("button", { name: new RegExp(`^${playerName}`) }).first().click();
  await expect(emTime(2, adminName)).toBeVisible();
  await expect(emTime(1, playerName)).toBeVisible();
  // e de volta, para seguir o roteiro
  await quadro.getByRole("button", { name: new RegExp(`^${playerName}`) }).first().click();
  await quadro.getByRole("button", { name: new RegExp(`^${adminName}`) }).first().click();
  await expect(emTime(1, adminName)).toBeVisible();
  await expect(emTime(2, playerName)).toBeVisible();

  // ---- cores dos times: escolher a cor de outro time troca as duas
  const corDoTime = (team: number) => page.getByRole("button", { name: `Trocar a cor do Time ${team}` });
  await expect(corDoTime(1)).toContainText("Laranja");
  await corDoTime(1).click();
  await page.getByRole("dialog", { name: "Cor do Time 1" }).getByRole("button", { name: "Verde" }).click();
  await expect(corDoTime(1)).toContainText("Verde");
  await corDoTime(1).click();
  await page.getByRole("dialog", { name: "Cor do Time 1" }).getByRole("button", { name: "Azul" }).click();
  await expect(corDoTime(1)).toContainText("Azul");
  await expect(corDoTime(2)).toContainText("Verde");

  // ---- times em campo: o confronto vem sugerido e dá para trocar antes de começar
  await expect(page.getByText("Time 1 x Time 2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Alterar times em campo" }).click();
  const folhaTimes = page.getByRole("dialog", { name: "Times em campo" });
  await folhaTimes.getByRole("group", { name: "Primeiro time" }).getByRole("button", { name: "Time 2" }).click();
  await expect(folhaTimes.getByText("Escolha dois times diferentes.")).toBeVisible();
  await expect(folhaTimes.getByRole("button", { name: "Usar estes times" })).toBeDisabled();
  await folhaTimes.getByRole("group", { name: "Segundo time" }).getByRole("button", { name: "Time 1" }).click();
  await folhaTimes.getByRole("button", { name: "Usar estes times" }).click();
  await expect(page.getByText("Time 2 x Time 1", { exact: true })).toBeVisible();
  // volta ao sugerido para seguir o roteiro
  await page.getByRole("button", { name: "Alterar times em campo" }).click();
  await folhaTimes.getByRole("group", { name: "Primeiro time" }).getByRole("button", { name: "Time 1" }).click();
  await folhaTimes.getByRole("group", { name: "Segundo time" }).getByRole("button", { name: "Time 2" }).click();
  await folhaTimes.getByRole("button", { name: "Usar estes times" }).click();
  await expect(page.getByText("Time 1 x Time 2", { exact: true })).toBeVisible();

  // sorteio dos dois times que começam (só na primeira partida do dia)
  await page.getByRole("button", { name: "Sortear confronto" }).click();
  await expect(page.getByText(/^Time [12] x Time [12]$/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Sortear de novo" })).toBeVisible();
  // volta ao confronto do roteiro
  await page.getByRole("button", { name: "Alterar times em campo" }).click();
  await folhaTimes.getByRole("group", { name: "Primeiro time" }).getByRole("button", { name: "Time 1" }).click();
  await folhaTimes.getByRole("group", { name: "Segundo time" }).getByRole("button", { name: "Time 2" }).click();
  await folhaTimes.getByRole("button", { name: "Usar estes times" }).click();
  await expect(page.getByText("Time 1 x Time 2", { exact: true })).toBeVisible();

  // ---- partida 1: gol com assistência, desfazer, encerrar
  await page.getByRole("button", { name: "Começar" }).click();
  await expect(page).toHaveURL(/\/jogo$/);
  await expect(page.getByRole("heading", { name: "Partida 1" })).toBeVisible();
  // a partida nasce parada, com o tempo todo no relógio, e só conta depois de iniciar
  await expect(page.getByRole("timer", { name: "Jogo parado" })).toBeVisible();
  await page.getByRole("button", { name: "Iniciar partida" }).click();
  await expect(page.getByRole("timer", { name: "Jogo rolando" })).toBeVisible();

  // tocar no time mostra quem joga por ele; o admin marca quem saiu e quem voltou
  await page.getByRole("button", { name: "Ver os jogadores do Time 1" }).click();
  await expect(page.getByRole("heading", { name: "Jogadores do Time 1" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Em campo pelo Time 1" }).getByText(guests[0])).toBeVisible();
  await page.getByRole("button", { name: `${guests[0]} saiu` }).click();
  await expect(page.getByRole("region", { name: "Saíram do Time 1" }).getByText(guests[0])).toBeVisible();
  await page.getByRole("button", { name: `${guests[0]} voltou` }).click();
  await expect(page.getByRole("region", { name: "Saíram do Time 1" })).toHaveCount(0);
  await page.getByRole("button", { name: "Voltar ao jogo" }).click();

  const goal = async () => {
    await page.getByRole("button", { name: "Gol do Time 1" }).click();
    await page.getByRole("group", { name: "Quem fez" }).getByRole("button", { name: adminName }).click();
    await page.getByRole("group", { name: "Assistência" }).getByRole("button", { name: guests[0] }).click();
    await page.getByRole("button", { name: "Confirmar gol" }).click();
  };
  await goal();
  await expect(page.getByLabel("Placar do Time 1")).toHaveText("1");
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(page.getByLabel("Placar do Time 1")).toHaveText("0");
  await goal();
  await expect(page.getByLabel("Placar do Time 1")).toHaveText("1");

  // corrige a assistência no meio da partida: o placar e o lance continuam, só muda o nome
  await page.getByRole("link", { name: "Corrigir lances" }).click();
  await expect(page.getByText(`${adminName}, assist. de ${guests[0]}`)).toBeVisible();
  await page.getByRole("button", { name: new RegExp(`^Editar: ${adminName}`) }).click();
  await page.getByRole("group", { name: "Assistência" }).getByRole("button", { name: "Sem assistência" }).click();
  await page.getByRole("button", { name: "Salvar correção" }).click();
  await expect(page.getByText(`assist. de ${guests[0]}`)).toHaveCount(0);
  await expect(page.getByText("Time 1 1 x 0 Time 2")).toBeVisible();
  await page.getByRole("link", { name: "Jogo", exact: true }).click();
  await expect(page).toHaveURL(/\/jogo$/);
  await expect(page.getByLabel("Placar do Time 1")).toHaveText("1");

  // quem não é admin só assiste
  await player.goto(`${peladaUrl}/jogo`);
  await expect(player.getByLabel("Placar do Time 1")).toHaveText("1");
  await expect(player.getByRole("button", { name: "Gol do Time 1" })).toHaveCount(0);

  await page.getByRole("button", { name: "Pausar" }).click();
  await expect(page.getByRole("timer", { name: "Jogo parado" })).toBeVisible();
  await page.getByRole("button", { name: "Encerrar", exact: true }).click();
  await page.getByRole("button", { name: "Encerrar partida" }).click();
  await expect(page.getByRole("heading", { name: "Time 1 venceu" })).toBeVisible();

  // ---- partida 2: empate sem gols (com 2 times não há o que decidir)
  // a partida 2 começa com os times trocados de lado (Time 2 x Time 1), escolhidos pelo admin
  await page.getByRole("button", { name: "Alterar times em campo" }).click();
  await folhaTimes.getByRole("group", { name: "Primeiro time" }).getByRole("button", { name: "Time 2" }).click();
  await folhaTimes.getByRole("group", { name: "Segundo time" }).getByRole("button", { name: "Time 1" }).click();
  await folhaTimes.getByRole("button", { name: "Usar estes times" }).click();
  await expect(page.getByText("Time 2 x Time 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Começar próxima" }).click();
  await expect(page.getByRole("heading", { name: "Partida 2" })).toBeVisible();
  // tirar alguém da partida e colocar de volta como "entrou para completar o time"
  await page.getByRole("button", { name: "Ver os jogadores do Time 1" }).click();
  await page.getByRole("button", { name: `Tirar ${guests[0]} da partida` }).click();
  await expect(page.getByRole("region", { name: "Em campo pelo Time 1" }).getByText(guests[0])).toHaveCount(0);
  await page.getByRole("group", { name: "Entra no Time 1" }).getByRole("button", { name: guests[0] }).click();
  await expect(page.getByRole("region", { name: "Em campo pelo Time 1" }).getByText(guests[0])).toBeVisible();
  await page.getByRole("button", { name: "Voltar ao jogo" }).click();
  await page.getByRole("button", { name: "Encerrar", exact: true }).click();
  await page.getByRole("button", { name: "Encerrar partida" }).click();
  await expect(page.getByRole("heading", { name: "Empate" })).toBeVisible();
  await page.getByRole("link", { name: "Ver resumo do dia" }).click();

  // ---- resumo, correção e encerramento
  await expect(page.getByRole("link", { name: "Editar partida 1" })).toBeVisible();
  await page.getByRole("link", { name: "Editar partida 2" }).click();
  await page.getByRole("button", { name: "Gol do Time 2" }).click();
  await page.getByRole("group", { name: "Quem fez" }).getByRole("button", { name: playerName }).click();
  await page.getByRole("button", { name: "Confirmar gol" }).click();
  await expect(page.getByText("Time 2 1 x 0 Time 1")).toBeVisible();
  await page.getByRole("link", { name: "Dia", exact: true }).click();

  await page.getByRole("link", { name: "Estatísticas do dia" }).click();
  await expect(page.getByText(adminName)).toBeVisible();
  await page.getByRole("button", { name: "Encerrar o dia" }).click();
  await page.getByRole("button", { name: "Encerrar e abrir votação" }).click();
  await expect(page.getByRole("link", { name: "Votar no MVP e no bagre" })).toBeVisible();

  // ---- votação: aviso na tela inicial, sem votar em si mesmo
  await player.goto("/");
  await player.getByRole("link", { name: /Vote no MVP e no bagre/ }).click();
  const mvp = player.getByRole("group", { name: "Quem foi o MVP?" });
  await expect(mvp.getByRole("button", { name: playerName })).toHaveCount(0);
  await mvp.getByRole("button", { name: adminName }).click();
  await player.getByRole("group", { name: "Quem foi o bagre?" }).getByRole("button", { name: guests[1] }).click();
  await player.getByRole("button", { name: "Votar", exact: true }).click();
  await player.getByRole("button", { name: "Confirmar voto" }).click();
  await expect(player.getByText("Voto registrado!")).toBeVisible();
  await player.goto("/");
  await expect(player.getByRole("link", { name: /Vote no MVP e no bagre/ })).toHaveCount(0);
  // o voto é único: voltar à tela de voto mostra que já votou, sem formulário
  await player.goto(page.url().replace(/\/dias\/([^/?]+).*/, "/dias/$1/votar"));
  await expect(player.getByText("Você já votou")).toBeVisible();
  await expect(player.getByRole("button", { name: "Votar", exact: true })).toHaveCount(0);

  // o admin acompanha só quantos votaram
  await page.reload();
  await expect(page.getByRole("status").filter({ hasText: /1 de \d+ já votou/ })).toBeVisible();

  await page.getByRole("button", { name: "Encerrar votação" }).click();
  await page.getByRole("button", { name: "Encerrar e mostrar resultado" }).click();
  await expect(page.getByRole("region", { name: "Prêmios" }).getByText("MVP")).toBeVisible();

  // ---- estatísticas: as minhas e o ranking
  await page.goto("/estatisticas");
  await expect(page.getByRole("region", { name: "Frequência" })).toContainText("1 de 1 dia de fut");
  await page.getByRole("link", { name: "Das peladas" }).click();
  await expect(page).toHaveURL(/aba=peladas/);
  await expect(page.getByLabel("Pelada", { exact: true })).toHaveCount(0); // uma só: sem filtro
  await expect(page.getByRole("link", { name: new RegExp(adminName) })).toBeVisible();
  // busca por nome no ranking: mantém a posição de quem aparece
  // a lista muda enquanto digita, sem botão
  await page.getByLabel("Buscar jogador por nome ou apelido").fill(playerName.toLowerCase());
  await expect(page.getByRole("link", { name: new RegExp(playerName) })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(adminName) })).toHaveCount(0);
  await page.getByLabel("Buscar jogador por nome ou apelido").fill("");
  await expect(page.getByRole("link", { name: new RegExp(adminName) })).toBeVisible();
  // só quem tem MVP aparece quando o filtro é MVP
  await page.getByText("Filtros").click();
  await page.getByRole("link", { name: "MVP", exact: true }).click();
  await expect(page.getByRole("link", { name: new RegExp(playerName) })).toHaveCount(0);
  await page.getByRole("link", { name: new RegExp(adminName) }).click();
  await expect(page.getByRole("heading", { name: adminName })).toBeVisible();
  await expect(page.getByText("MVP x1")).toBeVisible();

  // ---- perfil: apelido, celular e regras
  await page.goto("/perfil/editar");
  await page.getByLabel("Apelido").fill(`Cap${tag}`);
  await page.getByLabel("Celular (opcional)").fill("(61) 99999-0000");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Perfil atualizado!")).toBeVisible();
  await page.goto("/perfil");
  await expect(page.getByRole("link", { name: /Apelido/ })).toContainText(`Cap${tag}`);
  await page.goto(grupoUrl);
  await page.getByRole("link", { name: /Regras do fut/ }).click();
  await page.getByRole("button", { name: "Aumentar Duração", exact: true }).click();
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Regras salvas!")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("group", { name: "Duração", exact: true }).locator("output")).toHaveText("11'");

  // jogador não vê as telas de admin
  await player.goto(`${grupoUrl}/regras`);
  await expect(player).toHaveURL(/\/$/);
});
