-- Estatísticas por função: goleiro e linha contam separado. Transação com ROLLBACK.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(8);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('20000000-0000-0000-0000-0000000000' || s)::uuid, 'estgk.' || s || '@test.invalid',
       json_build_object('display_name', 'Estgk ' || s)::jsonb, 'authenticated', 'authenticated'
from unnest(array['a1','b1','c1']) s;
insert into public.groups (name, slug) values ('Grupo Goleiro', 'pgtap-goleiro');
insert into public.group_members (group_id, user_id, role)
select g.id, ('20000000-0000-0000-0000-0000000000' || s)::uuid, 'player'::public.group_role
from public.groups g, unnest(array['a1','b1','c1']) s where g.slug = 'pgtap-goleiro';

create temp table t (k text primary key, v uuid);
insert into t select 'group', id from public.groups where slug = 'pgtap-goleiro';
insert into t select right(user_id::text, 2), id from public.athletes where group_id = (select v from t where k = 'group');
create function pg_temp.id(p text) returns uuid language sql stable as $$ select v from t where k = p $$;

insert into public.peladas (group_id, day) values (pg_temp.id('group'), '2026-12-16');
insert into t select 'pelada', id from public.peladas where group_id = pg_temp.id('group');
insert into public.games (id, pelada_id, number, team_a, team_b, duration_s, goal_limit, ended_at) values
  ('20000000-0000-0000-0000-0000000000f1', pg_temp.id('pelada'), 1, 1, 2, 600, 3, now()),
  ('20000000-0000-0000-0000-0000000000f2', pg_temp.id('pelada'), 2, 1, 2, 600, 3, now()),
  ('20000000-0000-0000-0000-0000000000f3', pg_temp.id('pelada'), 3, 1, 2, 600, 3, now());

-- jogo 1: a é goleiro do time 1, que vence 1 x 0 (a não sofre gol)
-- jogo 2: a joga na linha pelo time 2, que vence 2 x 1 com 2 gols dele
-- jogo 3: a é goleiro do time 1 e faz um gol; 1 x 1
insert into public.game_players (game_id, athlete_id, team_no, is_goalkeeper) values
  ('20000000-0000-0000-0000-0000000000f1', pg_temp.id('a1'), 1, true),
  ('20000000-0000-0000-0000-0000000000f1', pg_temp.id('b1'), 1, false),
  ('20000000-0000-0000-0000-0000000000f1', pg_temp.id('c1'), 2, false),
  ('20000000-0000-0000-0000-0000000000f2', pg_temp.id('a1'), 2, false),
  ('20000000-0000-0000-0000-0000000000f2', pg_temp.id('b1'), 1, false),
  ('20000000-0000-0000-0000-0000000000f2', pg_temp.id('c1'), 2, false),
  ('20000000-0000-0000-0000-0000000000f3', pg_temp.id('a1'), 1, true),
  ('20000000-0000-0000-0000-0000000000f3', pg_temp.id('b1'), 1, false),
  ('20000000-0000-0000-0000-0000000000f3', pg_temp.id('c1'), 2, false);
insert into public.game_events (game_id, kind, team_no, athlete_id, assist_id) values
  ('20000000-0000-0000-0000-0000000000f1', 'goal', 1, pg_temp.id('b1'), null),
  ('20000000-0000-0000-0000-0000000000f1', 'penalty_save', 1, pg_temp.id('a1'), null),
  ('20000000-0000-0000-0000-0000000000f2', 'goal', 2, pg_temp.id('a1'), pg_temp.id('c1')),
  ('20000000-0000-0000-0000-0000000000f2', 'goal', 2, pg_temp.id('a1'), null),
  ('20000000-0000-0000-0000-0000000000f2', 'goal', 1, pg_temp.id('b1'), null),
  ('20000000-0000-0000-0000-0000000000f3', 'goal', 1, pg_temp.id('a1'), pg_temp.id('b1')),
  ('20000000-0000-0000-0000-0000000000f3', 'goal', 2, pg_temp.id('c1'), null);

select results_eq(
  $$ select games, field_games, wins, draws, losses from public.athlete_stats(pg_temp.id('group')) where athlete_id = pg_temp.id('a1') $$,
  $$ values (3, 1, 1, 0, 0) $$, 'colunas de linha continuam só com a linha');
select results_eq(
  $$ select gk_games, gk_wins, gk_draws, gk_losses from public.athlete_stats(pg_temp.id('group')) where athlete_id = pg_temp.id('a1') $$,
  $$ values (2, 1, 1, 0) $$, 'goleiro soma o resultado do time que defendeu, inclusive empate');
select results_eq(
  $$ select clean_sheets, penalty_saves from public.athlete_stats(pg_temp.id('group')) where athlete_id = pg_temp.id('a1') $$,
  $$ values (1, 1) $$, 'jogo sem sofrer gol e pênalti defendido');
select results_eq(
  $$ select field_goals, gk_goals, goals from public.athlete_stats(pg_temp.id('group')) where athlete_id = pg_temp.id('a1') $$,
  $$ values (2, 1, 3) $$, 'gols separados por função e total');
select results_eq(
  $$ select field_assists, gk_assists, assists from public.athlete_stats(pg_temp.id('group')) where athlete_id = pg_temp.id('b1') $$,
  $$ values (1, 0, 1) $$, 'assistência de quem estava na linha');
select results_eq(
  $$ select gk_games, gk_wins, gk_goals from public.athlete_stats(pg_temp.id('group')) where athlete_id = pg_temp.id('c1') $$,
  $$ values (0, 0, 0) $$, 'quem nunca foi goleiro fica com zero como goleiro');
select results_eq(
  $$ select wins, draws, losses from public.athlete_stats(pg_temp.id('group')) where athlete_id = pg_temp.id('c1') $$,
  $$ values (1, 1, 1) $$, 'linha: vitória, empate e derrota contadas');
select is((select count(*)::int from public.athlete_stats(pg_temp.id('group')) where games > 0), 3, 'os três jogadores aparecem');

select * from finish();
rollback;
