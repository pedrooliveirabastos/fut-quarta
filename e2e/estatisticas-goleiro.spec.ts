import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// Estatísticas separadas por função: quem já foi goleiro vê Linha / Goleiro, e o ranking tem a visão de goleiros.

function sql(command: string) {
  execFileSync("docker", ["exec", "supabase_db_fut-quarta", "psql", "-U", "postgres", "-c", command]);
}

const run = Date.now();
const tag = String(run % 100000);
const password = "senhaForte123";

test("goleiro tem estatísticas e ranking próprios", async ({ page }) => {
  test.setTimeout(120_000);
  const email = `goleiro.${run}@teste.com`;
  const name = `Goleiro ${tag}`;
  const nickname = `Goleiro${tag}`; // o apelido é o nome sem espaço
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/$/);

  // jogo 1: ele é goleiro e o time dele vence 1 x 0; jogo 2: ele joga na linha, faz 1 gol e o time vence 1 x 0
  sql("delete from public.peladas where day between '2025-01-01' and '2025-12-31'");
  sql(`insert into public.group_members (group_id, user_id, role)
       select g.id, p.id, 'player' from public.profiles p, public.groups g
       where p.display_name = '${name}' and g.slug = 'fut-quarta'
       on conflict do nothing`);
  sql(`insert into public.peladas (group_id, day) select id, make_date(2025, 1 + ${run % 12}, 1 + ${run % 28}) from public.groups where slug = 'fut-quarta'`);
  sql(`with me as (select a.id from public.athletes a join public.profiles p on p.id = a.user_id where p.display_name = '${name}'),
            other as (select id from public.athletes where group_id = (select id from public.groups where slug = 'fut-quarta') and id not in (select id from me) limit 1),
            pe as (select id from public.peladas where day between '2025-01-01' and '2025-12-31' limit 1),
            g1 as (insert into public.games (pelada_id, number, team_a, team_b, duration_s, goal_limit, ended_at)
                   select id, 1, 1, 2, 600, 3, now() from pe returning id),
            g2 as (insert into public.games (pelada_id, number, team_a, team_b, duration_s, goal_limit, ended_at)
                   select id, 2, 1, 2, 600, 3, now() from pe returning id),
            gp1 as (insert into public.game_players (game_id, athlete_id, team_no, is_goalkeeper)
                    select g1.id, me.id, 1, true from g1, me returning 1),
            gp2 as (insert into public.game_players (game_id, athlete_id, team_no, is_goalkeeper)
                    select g2.id, me.id, 2, false from g2, me returning 1),
            ev1 as (insert into public.game_events (game_id, kind, team_no, athlete_id)
                    select g1.id, 'goal', 1, other.id from g1, other returning 1),
            ev2 as (insert into public.game_events (game_id, kind, team_no, athlete_id)
                    select g2.id, 'goal', 2, me.id from g2, me returning 1)
       select 1`);

  await page.goto("/estatisticas");
  const funcao = page.getByRole("group", { name: "Função" });
  await expect(funcao).toBeVisible();
  // linha: 1 partida, 1 vitória, 1 gol; sem cartões de goleiro
  await expect(page.getByText("Sem sofrer gol")).toHaveCount(0);
  await funcao.getByRole("link", { name: "Goleiro" }).click();
  await expect(page).toHaveURL(/funcao=goleiro/);
  await expect(page.getByText("Sem sofrer gol")).toBeVisible();
  await expect(page.getByText("Pênaltis pegos")).toBeVisible();
  await expect(page.getByText(/de vitórias nas partidas de goleiro/)).toContainText("100%");

  // ranking de goleiros
  await page.goto("/estatisticas?aba=peladas&funcao=goleiro");
  await expect(page.getByRole("group", { name: "Função" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar jogador por nome ou apelido" }).fill(nickname);
  await expect(page.getByRole("link", { name: new RegExp(nickname) })).toBeVisible();
  // o nome completo (com espaço) também acha o atleta; na lista aparece o apelido
  await page.getByRole("searchbox", { name: "Buscar jogador por nome ou apelido" }).fill(name.toLowerCase());
  await expect(page.getByRole("link", { name: new RegExp(nickname) })).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar jogador por nome ou apelido" }).fill("zzzz");
  await expect(page.getByText("Ninguém com esse nome nesse ranking.")).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar jogador por nome ou apelido" }).fill(nickname);
  await expect(page.getByRole("link", { name: new RegExp(nickname) })).toBeVisible();
  await expect(page.getByText("Sem sofrer gol").first()).toBeVisible();
});
