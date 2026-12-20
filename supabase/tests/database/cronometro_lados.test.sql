-- Partida nasce parada, +1 min, troca de lados e tiers em lote.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(10);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('30000000-0000-0000-0000-0000000000' || s)::uuid, 'cl.' || s || '@test.invalid',
       json_build_object('display_name', 'CL ' || s)::jsonb, 'authenticated', 'authenticated'
from unnest(array['a1','b1','b2','c1','c2']) s;
insert into public.groups (name, slug) values ('Grupo CL', 'pgtap-cl');
insert into public.group_members (group_id, user_id, role)
select g.id, ('30000000-0000-0000-0000-0000000000' || s)::uuid,
       case when s = 'a1' then 'admin' else 'player' end::public.group_role
from public.groups g, unnest(array['a1','b1','b2','c1','c2']) s where g.slug = 'pgtap-cl';

create temp table t (k text primary key, v uuid);
grant select, insert on t to authenticated, anon;
insert into t select 'group', id from public.groups where slug = 'pgtap-cl';
insert into t select right(user_id::text, 2), id from public.athletes where group_id = (select v from t where k = 'group');
create function pg_temp.id(p text) returns uuid language sql stable as $$ select v from t where k = p $$;
create function pg_temp.login(s text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '30000000-0000-0000-0000-0000000000' || s, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

select pg_temp.login('a1');
insert into public.peladas (group_id, day) values (pg_temp.id('group'), '2026-12-22');
insert into t select 'dia', id from public.peladas where group_id = pg_temp.id('group');
update public.peladas set team_count = 2 where id = pg_temp.id('dia');
insert into public.pelada_players (pelada_id, athlete_id, is_goalkeeper, team_no) values
  (pg_temp.id('dia'), pg_temp.id('b1'), false, 1),
  (pg_temp.id('dia'), pg_temp.id('b2'), false, 2),
  (pg_temp.id('dia'), pg_temp.id('c1'), true, null),
  (pg_temp.id('dia'), pg_temp.id('c2'), true, null);

-- tiers em lote
select public.set_tiers(pg_temp.id('dia'), jsonb_build_array(jsonb_build_array(pg_temp.id('b2'), pg_temp.id('b1'))));
select is((select tier::int from public.pelada_players where pelada_id = pg_temp.id('dia') and athlete_id = pg_temp.id('b1')), 1, 'tier gravado');
select is((select tier_order::int from public.pelada_players where pelada_id = pg_temp.id('dia') and athlete_id = pg_temp.id('b1')), 2, 'ordem do tier gravada');

-- a partida nasce parada
insert into t values ('jogo', public.start_game(pg_temp.id('dia'), 1::smallint, 2::smallint));
select is((select running_since from public.games where id = pg_temp.id('jogo')), null, 'partida nasce parada');
select public.toggle_timer(pg_temp.id('jogo'));
select isnt((select running_since from public.games where id = pg_temp.id('jogo')), null, 'iniciar põe o cronômetro para rodar');

-- +1 minuto
select public.add_game_minute(pg_temp.id('jogo'));
select is((select duration_s from public.games where id = pg_temp.id('jogo')), 660, 'mais um minuto no tempo');

-- trocar lados: goleiro fixo vai junto com o gol
select is((select team_no::int from public.game_players where game_id = pg_temp.id('jogo') and is_goalkeeper order by team_no limit 1), 1, 'antes: goleiro do gol 1 joga pelo time 1');
select public.swap_sides(pg_temp.id('jogo'));
select is((select team_a::int from public.games where id = pg_temp.id('jogo')), 2, 'time 2 passa para o lado de cima');
select is((select count(*)::int from public.game_players where game_id = pg_temp.id('jogo') and is_goalkeeper and team_no = 2 and athlete_id = (select athlete_id from public.pelada_players where pelada_id = pg_temp.id('dia') and gk_slot = 1)), 1, 'goleiro do gol de cima passa a defender o time 2');

-- depois do primeiro lance, com goleiro fixo, não troca mais
insert into public.game_events (game_id, kind, team_no, athlete_id) values (pg_temp.id('jogo'), 'goal', 1, pg_temp.id('b1'));
select throws_ok($$ select public.swap_sides(pg_temp.id('jogo')) $$, '23514', null, 'goleiro fixo: sem troca depois do primeiro lance');

-- jogador comum não mexe no tempo
select pg_temp.login('b1');
select public.add_game_minute(pg_temp.id('jogo'));
select is((select duration_s from public.games where id = pg_temp.id('jogo')), 660, 'jogador NÃO acrescenta tempo');

select * from finish();
rollback;
