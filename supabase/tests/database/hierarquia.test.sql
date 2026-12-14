-- Admin do sistema, admin da pelada, vínculo de jogadores, regras por dia e
-- frequência. Transação com ROLLBACK em dados próprios.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(25);

-- 5a admin do sistema · a1 admin da pelada · b1 jogador · c1 conta sem pelada
insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('20000000-0000-0000-0000-0000000000' || s)::uuid, 'hier.' || s || '@test.invalid',
       json_build_object('display_name', 'Hier ' || s)::jsonb, 'authenticated', 'authenticated'
from unnest(array['5a','a1','b1','c1']) s;
insert into private.system_admins values ('20000000-0000-0000-0000-00000000005a');

create temp table t (k text primary key, v uuid);
grant select, insert on t to authenticated;
create function pg_temp.uid(s text) returns uuid language sql immutable as $$
  select ('20000000-0000-0000-0000-0000000000' || s)::uuid
$$;
create function pg_temp.login(s text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(s), 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;
create function pg_temp.id(p text) returns uuid language sql stable as $$ select v from t where k = p $$;

-- só o admin do sistema cria pelada
select pg_temp.login('a1');
select throws_ok($$ select public.create_group('Pelada do a1') $$, '42501', null, 'jogador NÃO cria pelada');
select pg_temp.login('5a');
select lives_ok($$ insert into t values ('g', public.create_group('Pelada Hierarquia')) $$, 'admin do sistema cria pelada');
select is((select role::text from public.group_members where group_id = pg_temp.id('g') and user_id = pg_temp.uid('5a')),
  'admin', 'quem cria vira admin da pelada');
select throws_ok($$ select public.create_group(' pelada  HIERARQUIA ') $$, '23505', null, 'nome de pelada não repete');
select lives_ok($$ insert into public.group_members (group_id, user_id) values (pg_temp.id('g'), pg_temp.uid('a1')) $$,
  'admin vincula um usuário');
update public.group_members set role = 'admin' where group_id = pg_temp.id('g') and user_id = pg_temp.uid('a1');

-- o segundo admin tem as mesmas permissões naquela pelada
select pg_temp.login('a1');
select lives_ok($$ insert into public.group_members (group_id, user_id) values (pg_temp.id('g'), pg_temp.uid('b1')) $$,
  'admin da pelada vincula jogador');
select is((select count(*)::int from public.users_to_add(pg_temp.id('g'), 'hier c1')), 1, 'admin busca contas fora da pelada');
select throws_ok($$ insert into private.system_admins values (pg_temp.uid('a1')) $$, '42501', null,
  'admin da pelada NÃO vira admin do sistema');

-- só o admin do sistema tira um admin
select throws_ok($$ update public.group_members set role = 'player' where group_id = pg_temp.id('g') and user_id = pg_temp.uid('5a') $$,
  '42501', null, 'admin da pelada NÃO rebaixa outro admin');
select throws_ok($$ delete from public.group_members where group_id = pg_temp.id('g') and user_id = pg_temp.uid('5a') $$,
  '42501', null, 'admin da pelada NÃO remove outro admin');
select pg_temp.login('5a');
select lives_ok($$ update public.group_members set role = 'player' where group_id = pg_temp.id('g') and user_id = pg_temp.uid('a1') $$,
  'admin do sistema rebaixa um admin');
select lives_ok($$ update public.group_members set role = 'admin' where group_id = pg_temp.id('g') and user_id = pg_temp.uid('a1') $$,
  'e promove de novo');

-- jogador não administra; quem é de fora não vê
select pg_temp.login('b1');
select throws_ok($$ insert into public.group_members (group_id, user_id) values (pg_temp.id('g'), pg_temp.uid('c1')) $$,
  '42501', null, 'jogador NÃO vincula ninguém');
select is((select count(*)::int from public.users_to_add(pg_temp.id('g'))), 0, 'jogador NÃO lista contas de fora');
select pg_temp.login('c1');
select is((select count(*)::int from public.groups where id = pg_temp.id('g')), 0, 'quem não está na pelada NÃO a vê');

-- regras: cada dia copia o modelo e trava quando o jogo começa
select pg_temp.login('a1');
insert into public.group_rules (group_id, duration_min) values (pg_temp.id('g'), 7);
insert into public.peladas (group_id, day) values (pg_temp.id('g'), '2026-01-07'), (pg_temp.id('g'), '2026-01-14');
insert into t select 'd1', id from public.peladas where group_id = pg_temp.id('g') and day = '2026-01-07';
insert into t select 'd2', id from public.peladas where group_id = pg_temp.id('g') and day = '2026-01-14';
select is((select duration_min::int from public.peladas where id = pg_temp.id('d1')), 7, 'dia novo copia o modelo');
select lives_ok($$ update public.peladas set duration_min = 12 where id = pg_temp.id('d1') $$, 'ajusta o dia antes de começar');
select is((select duration_min::int from public.group_rules where group_id = pg_temp.id('g')), 7, 'ajustar o dia não muda o modelo');

reset role;
set local role postgres;
-- b1 entrou depois do 1º dia e jogou o 2º
update public.group_members set joined_at = '2026-01-10' where group_id = pg_temp.id('g') and user_id = pg_temp.uid('b1');
update public.group_members set joined_at = '2026-01-01' where group_id = pg_temp.id('g') and user_id <> pg_temp.uid('b1');
insert into public.games (pelada_id, number, team_a, team_b, duration_s, goal_limit, ended_at, stays)
select v, 1, 1, 2, 600, 2, now(), 1 from t where k in ('d1', 'd2');
insert into public.game_players (game_id, athlete_id, team_no)
select g.id, a.id, 1 from public.games g join public.athletes a
  on a.group_id = pg_temp.id('g') and (a.user_id = pg_temp.uid('a1') or (a.user_id = pg_temp.uid('b1') and g.pelada_id = pg_temp.id('d2')))
where g.pelada_id in (pg_temp.id('d1'), pg_temp.id('d2'));

select pg_temp.login('a1');
select throws_ok($$ update public.peladas set duration_min = 5 where id = pg_temp.id('d1') $$, '23514', null,
  'regras do dia não mudam depois que o jogo começa');
create function pg_temp.freq(s text) returns text language sql stable as $$
  select d.days || '/' || d.eligible_days from public.athlete_days(pg_temp.id('g')) d
  join public.athletes a on a.id = d.athlete_id where a.user_id = pg_temp.uid(s)
$$;
select is(pg_temp.freq('a1'), '2/2', 'foi em todos os dias');
select is(pg_temp.freq('b1'), '1/1', 'conta só a partir da entrada na pelada');
select is(pg_temp.freq('5a'), '0/2', 'quem nunca foi tem 0');

-- sair da pelada não apaga o histórico
select lives_ok($$ delete from public.group_members where group_id = pg_temp.id('g') and user_id = pg_temp.uid('b1') $$,
  'admin remove jogador');
select is((select count(*)::int from public.athletes where group_id = pg_temp.id('g') and user_id = pg_temp.uid('b1')), 1,
  'o histórico do removido continua');

-- cadastro com nome igual ao apelido de outro é recusado
reset role;
set local role postgres;
update public.profiles set nickname = 'Craque Unico' where id = pg_temp.uid('c1');
select throws_ok(
  $$ insert into auth.users (id, email, raw_user_meta_data, aud, role)
     values (gen_random_uuid(), 'hier.dup@test.invalid', '{"display_name":"craque único"}', 'authenticated', 'authenticated') $$,
  '23505', null, 'cadastro não usa o apelido de outra pessoa');

select * from finish();
rollback;
