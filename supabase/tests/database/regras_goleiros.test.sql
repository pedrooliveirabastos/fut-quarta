-- Regras novas: duração da 1ª partida, desempate "sai quem está há mais tempo" e goleiros.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('20000000-0000-0000-0000-0000000000' || s)::uuid, 'rg.' || s || '@test.invalid',
       json_build_object('display_name', 'RG ' || s)::jsonb, 'authenticated', 'authenticated'
from unnest(array['a1','b1','b2','b3','c1','c2','c3']) s;
insert into public.groups (name, slug) values ('Grupo RG', 'pgtap-rg');
insert into public.group_members (group_id, user_id, role)
select g.id, ('20000000-0000-0000-0000-0000000000' || s)::uuid,
       case when s = 'a1' then 'admin' else 'player' end::public.group_role
from public.groups g, unnest(array['a1','b1','b2','b3','c1','c2','c3']) s where g.slug = 'pgtap-rg';

create temp table t (k text primary key, v uuid);
grant select, insert on t to authenticated, anon;
insert into t select 'group', id from public.groups where slug = 'pgtap-rg';
insert into t select right(user_id::text, 2), id from public.athletes where group_id = (select v from t where k = 'group');
create function pg_temp.id(p text) returns uuid language sql stable as $$ select v from t where k = p $$;
create function pg_temp.login(s text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '20000000-0000-0000-0000-0000000000' || s, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- modelo da pelada com duração própria da 1ª partida, desempate por tempo e goleiro fixo
insert into public.group_rules (group_id, duration_min, first_duration_min, tie_rule)
values (pg_temp.id('group'), 7, 12, 'longest');

select pg_temp.login('a1');
insert into public.peladas (group_id, day) values (pg_temp.id('group'), '2026-12-16');
insert into t select 'dia', id from public.peladas where group_id = pg_temp.id('group');
update public.peladas set team_count = 3 where id = pg_temp.id('dia');
select is((select first_duration_min::int from public.peladas where id = pg_temp.id('dia')), 12, 'dia novo copia a duração da 1ª partida');
select is((select goalkeeper_mode from public.peladas where id = pg_temp.id('dia')), 'fixed', 'goleiros fixos por padrão');

insert into public.pelada_players (pelada_id, athlete_id, is_goalkeeper, team_no) values
  (pg_temp.id('dia'), pg_temp.id('b1'), false, 1),
  (pg_temp.id('dia'), pg_temp.id('b2'), false, 2),
  (pg_temp.id('dia'), pg_temp.id('b3'), false, 3);
-- ordem de chegada explícita: c1, c2, c3
insert into public.pelada_players (pelada_id, athlete_id, is_goalkeeper, added_at)
select pg_temp.id('dia'), pg_temp.id(s), true, now() + (n || ' minutes')::interval
from unnest(array['c1','c2','c3']) with ordinality as u(s, n);

-- goleiros: gols vazios recebem os primeiros por ordem de chegada; trocar de lugar troca com quem estava
select lives_ok($$ select public.fill_goalkeeper_slots(pg_temp.id('dia')) $$, 'preenche os gols');
select is((select gk_slot::int from public.pelada_players where pelada_id = pg_temp.id('dia') and athlete_id = pg_temp.id('c1')), 1, 'primeiro goleiro no gol 1');
select is((select gk_slot::int from public.pelada_players where pelada_id = pg_temp.id('dia') and athlete_id = pg_temp.id('c2')), 2, 'segundo goleiro no gol 2');
select public.set_goalkeeper_slot(pg_temp.id('dia'), pg_temp.id('c1'), 2::smallint);
select is((select gk_slot::int from public.pelada_players where pelada_id = pg_temp.id('dia') and athlete_id = pg_temp.id('c2')), 1, 'o outro goleiro troca de gol');
select public.set_goalkeeper_slot(pg_temp.id('dia'), pg_temp.id('c3'), 1::smallint);
select is((select gk_slot from public.pelada_players where pelada_id = pg_temp.id('dia') and athlete_id = pg_temp.id('c2')), null, 'quem estava no gol vai para a reserva');

-- 1ª partida usa a duração própria; goleiros entram pelos gols (g3 no gol 1, g1 no gol 2)
insert into t values ('jogo1', public.start_game(pg_temp.id('dia'), 1::smallint, 2::smallint));
select is((select duration_s from public.games where id = pg_temp.id('jogo1')), 720, 'primeira partida dura 12 min');
select is((select team_no::int from public.game_players where game_id = pg_temp.id('jogo1') and athlete_id = pg_temp.id('c3')), 1, 'goleiro do gol 1 joga pelo primeiro time');
select is((select team_no::int from public.game_players where game_id = pg_temp.id('jogo1') and athlete_id = pg_temp.id('c1')), 2, 'goleiro do gol 2 joga pelo segundo time');

-- empate na 1ª partida: as duas sequências são iguais, o admin decide
select public.end_game(pg_temp.id('jogo1'));
select is((select stays from public.games where id = pg_temp.id('jogo1')), null, 'empate com a mesma sequência fica sem decisão');
update public.games set stays = 1 where id = pg_temp.id('jogo1');

-- time 1 fica e joga contra o 3: empata de novo; o time 1 já jogou 2 seguidas, o 3 só 1
insert into t values ('g2game', public.start_game(pg_temp.id('dia'), 1::smallint, 3::smallint));
select is((select duration_s from public.games where id = pg_temp.id('g2game')), 420, 'demais partidas duram 7 min');
select public.end_game(pg_temp.id('g2game'));
select is((select stays::int from public.games where id = pg_temp.id('g2game')), 3, 'empate: sai quem está há mais tempo (time 1)');

-- as regras do dia não mudam depois que o jogo começa
select throws_ok($$ update public.peladas set goalkeeper_mode = 'team' where id = pg_temp.id('dia') $$, '23514', null, 'modo dos goleiros trava com o jogo');

select * from finish();
rollback;
