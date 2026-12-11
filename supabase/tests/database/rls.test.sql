-- Testes de segurança (RLS) — rode com:  npx supabase test db  (local)
--                                  ou:  npx supabase test db --remote
-- Tudo roda numa transação com ROLLBACK e num grupo isolado, então funciona
-- mesmo com dados reais no banco e não deixa rastros.
begin;
-- No remoto o CLI conecta com um papel temporário (cli_login_postgres):
-- assume o papel postgres, como no banco local.
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(43);

-- ---------------------------------------------------------------------------
-- Cenário: admin, jogador A, jogador B num grupo próprio dos testes.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-0000000000a1', 'pgtap.admin@test.invalid', '{"display_name":"pgTAP Admin"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b1', 'pgtap.a@test.invalid',     '{"display_name":"pgTAP Jogador A"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'pgtap.b@test.invalid',     '{"display_name":"pgTAP Jogador B"}', 'authenticated', 'authenticated');

insert into public.groups (name, slug) values ('Grupo pgTAP', 'pgtap-grupo');
insert into public.group_members (group_id, user_id, role)
select g.id, u.id, case when u.id = '00000000-0000-0000-0000-0000000000a1'::uuid then 'admin' else 'player' end::public.group_role
from public.groups g
cross join (values
  ('00000000-0000-0000-0000-0000000000a1'::uuid),
  ('00000000-0000-0000-0000-0000000000b1'::uuid),
  ('00000000-0000-0000-0000-0000000000b2'::uuid)) as u(id)
where g.slug = 'pgtap-grupo';

-- helpers
create function pg_temp.login(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;
create function pg_temp.logout() returns void language sql as $$
  select set_config('role', 'postgres', true);
$$;
create function pg_temp.gid() returns uuid language sql stable as $$
  select id from public.groups where slug = 'pgtap-grupo';
$$;
create function pg_temp.mid() returns uuid language sql stable as $$
  select id from public.matches where location = 'Quadra pgTAP';
$$;
create function pg_temp.test_ids() returns uuid[] language sql immutable as $$
  select array['00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1',
               '00000000-0000-0000-0000-0000000000b2']::uuid[];
$$;

-- 1-4: trigger de cadastro
select is((select count(*)::int from public.profiles where id = any (pg_temp.test_ids())), 3, 'cadastro cria perfil');
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'), 'pgTAP Jogador A', 'perfil usa o nome informado');
select is(
  (select gm.role::text from public.group_members gm join public.groups g on g.id = gm.group_id
   where g.is_default and gm.user_id = '00000000-0000-0000-0000-0000000000b1'),
  'player', 'novo usuário entra no grupo padrão como jogador');
select throws_ok(
  $$ insert into auth.users (id, email, aud, role) values (gen_random_uuid(), 'pgtap.a@test.invalid', 'authenticated', 'authenticated') $$,
  '23505', null, 'não permite dois usuários com o mesmo e-mail');

-- ---------------------------------------------------------------------------
-- Anônimo não vê nada
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon não lê perfis');
select throws_ok($$ select * from public.matches $$, '42501', null, 'anon não lê partidas');
reset role;

-- ---------------------------------------------------------------------------
-- Jogador A
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');

select is((select count(*)::int from public.profiles where id = any (pg_temp.test_ids())), 3,
  'jogador vê colegas do grupo');

select throws_ok(
  $$ insert into public.matches (group_id, played_at) values (pg_temp.gid(), now()) $$,
  '42501', null, 'jogador NÃO cria partida');

-- tentar se promover: o update não afeta linha nenhuma (RLS) => continua player
update public.group_members set role = 'admin'
 where user_id = '00000000-0000-0000-0000-0000000000b1' and group_id = pg_temp.gid();
select pg_temp.logout();
select is(
  (select role::text from public.group_members where user_id = '00000000-0000-0000-0000-0000000000b1' and group_id = pg_temp.gid()),
  'player', 'jogador NÃO consegue virar admin');

-- não pode editar perfil de outro
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
update public.profiles set display_name = 'Hackeado' where id = '00000000-0000-0000-0000-0000000000b2';
select pg_temp.logout();
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000b2'),
  'pgTAP Jogador B', 'jogador NÃO edita perfil de outro');

-- ---------------------------------------------------------------------------
-- Admin cria partida e escala todos
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select lives_ok(
  $$ insert into public.matches (group_id, played_at, location) values (pg_temp.gid(), now(), 'Quadra pgTAP') $$,
  'admin cria partida');
select is((select created_by from public.matches where id = pg_temp.mid()),
  '00000000-0000-0000-0000-0000000000a1'::uuid, 'created_by é o admin (não forjável)');
select lives_ok(
  $$ insert into public.match_players (match_id, user_id) values
     (pg_temp.mid(), '00000000-0000-0000-0000-0000000000a1'),
     (pg_temp.mid(), '00000000-0000-0000-0000-0000000000b1'),
     (pg_temp.mid(), '00000000-0000-0000-0000-0000000000b2') $$,
  'admin escala jogadores (inclusive ele mesmo)');
select lives_ok(
  $$ insert into public.player_stats (match_id, user_id, goals) values
     (pg_temp.mid(), '00000000-0000-0000-0000-0000000000a1', 2) $$,
  'admin lança a própria estatística (admin também joga)');

-- ---------------------------------------------------------------------------
-- Jogador A lança estatística
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select lives_ok(
  $$ insert into public.player_stats (match_id, user_id, goals, assists)
     values (pg_temp.mid(), '00000000-0000-0000-0000-0000000000b1', 3, 1) $$,
  'jogador lança a própria estatística');
select throws_ok(
  $$ insert into public.player_stats (match_id, user_id, goals)
     values (pg_temp.mid(), '00000000-0000-0000-0000-0000000000b2', 10) $$,
  '42501', null, 'jogador NÃO lança estatística de outro');
select throws_ok(
  $$ insert into public.match_players (match_id, user_id)
     values (pg_temp.mid(), '00000000-0000-0000-0000-0000000000b1') $$,
  '42501', null, 'jogador NÃO escala ninguém');
select throws_ok(
  $$ update public.player_stats set goals = 99
     where user_id = '00000000-0000-0000-0000-0000000000b1' and match_id = pg_temp.mid() $$,
  '23514', null, 'limite de gols validado no banco');

-- ---------------------------------------------------------------------------
-- Partida fechada: jogador não altera mais; admin sim
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
update public.matches set status = 'closed' where id = pg_temp.mid();

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
update public.player_stats set goals = 7
 where user_id = '00000000-0000-0000-0000-0000000000b1' and match_id = pg_temp.mid();
select pg_temp.logout();
select is((select goals::int from public.player_stats
           where user_id = '00000000-0000-0000-0000-0000000000b1' and match_id = pg_temp.mid()),
  3, 'jogador NÃO edita estatística com partida fechada');

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
update public.player_stats set goals = 4
 where user_id = '00000000-0000-0000-0000-0000000000b1' and match_id = pg_temp.mid();
select pg_temp.logout();
select is((select goals::int from public.player_stats
           where user_id = '00000000-0000-0000-0000-0000000000b1' and match_id = pg_temp.mid()),
  4, 'admin corrige estatística mesmo com partida fechada');

-- ---------------------------------------------------------------------------
-- Papéis
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select throws_ok(
  $$ update public.group_members set role = 'player'
     where user_id = '00000000-0000-0000-0000-0000000000a1' and group_id = pg_temp.gid() $$,
  '23514', null, 'último admin não pode se rebaixar');
select lives_ok(
  $$ update public.group_members set role = 'admin'
     where user_id = '00000000-0000-0000-0000-0000000000b2' and group_id = pg_temp.gid() $$,
  'admin promove outro jogador');
select pg_temp.logout();

-- Funções privadas não são chamáveis por usuários
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select throws_ok($$ select private.bootstrap_admin('pgtap.a@test.invalid') $$, '42501', null,
  'jogador NÃO executa bootstrap_admin');
select pg_temp.logout();

-- Todas as tabelas públicas têm RLS ligado
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0, 'todas as tabelas do schema public têm RLS');

-- Totais do ranking (view): somam certo e respeitam o RLS
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select results_eq(
  $$ select user_id, goals, assists from public.group_player_totals where group_id = pg_temp.gid() order by user_id $$,
  $$ values ('00000000-0000-0000-0000-0000000000a1'::uuid, 2, 0),
            ('00000000-0000-0000-0000-0000000000b1'::uuid, 4, 1) $$,
  'ranking soma as estatísticas por jogador');
select pg_temp.logout();
select ok(
  (select coalesce(reloptions, '{}') @> array['security_invoker=true'] from pg_class
   where oid = 'public.group_player_totals'::regclass),
  'a view do ranking aplica o RLS de quem consulta');
set local role anon;
select throws_ok($$ select * from public.group_player_totals $$, '42501', null, 'anon não lê o ranking');
reset role;
-- sai do grupo => não enxerga mais os totais dele
delete from public.group_members where user_id = '00000000-0000-0000-0000-0000000000b1' and group_id = pg_temp.gid();
create temp table pgtap_gid as select pg_temp.gid() as id;
grant select on pgtap_gid to authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.group_player_totals where group_id = (select id from pgtap_gid)), 0,
  'quem está fora do grupo NÃO vê o ranking dele');
select pg_temp.logout();

-- Nome único (login por nome ou e-mail)
select pg_temp.login('00000000-0000-0000-0000-0000000000b2');
select throws_ok(
  $$ update public.profiles set display_name = '  PGTÁP   jogador a ' where id = '00000000-0000-0000-0000-0000000000b2' $$,
  '23505', null, 'nome não repete, mesmo mudando maiúsculas, acentos e espaços');
select throws_ok(
  $$ update public.profiles set display_name = 'a@b' where id = '00000000-0000-0000-0000-0000000000b2' $$,
  '23514', null, 'nome não pode ter @');
select throws_ok($$ select public.login_email('pgTAP Admin') $$, '42501', null,
  'usuário logado NÃO descobre e-mail pelo nome');
select pg_temp.logout();
set local role anon;
select throws_ok($$ select public.login_email('pgTAP Admin') $$, '42501', null, 'anon NÃO descobre e-mail pelo nome');
select throws_ok($$ select public.display_name_taken('pgTAP Admin') $$, '42501', null, 'anon NÃO consulta nomes');
set local role service_role;
select is(public.login_email(' pgtap ADMIN '), 'pgtap.admin@test.invalid', 'o servidor acha o e-mail pelo nome');
reset role;
set local role postgres;
select throws_ok(
  $$ insert into auth.users (id, email, raw_user_meta_data, aud, role)
     values (gen_random_uuid(), 'pgtap.dup@test.invalid', '{"display_name":"pgtap admin"}', 'authenticated', 'authenticated') $$,
  '23505', null, 'cadastro com nome repetido é recusado');
insert into auth.users (id, email, aud, role)
values ('00000000-0000-0000-0000-0000000000c1', 'pgtap.a@outro.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000000c2', 'pgtap.a@mais.invalid', 'authenticated', 'authenticated');
select is(
  (select count(distinct display_name)::int from public.profiles
   where id in ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c2')),
  2, 'sem nome informado, gera um nome livre');

-- Peladas (o dia de futebol). Neste ponto b2 é admin e b1 saiu do grupo de teste.
create temp table pgtap_g as select pg_temp.gid() as id;
grant select on pgtap_g to authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select lives_ok(
  $$ insert into public.peladas (group_id, day) select id, '2026-12-16' from pgtap_g $$,
  'admin cria pelada');
select is((select created_by from public.peladas where group_id = (select id from pgtap_g)),
  '00000000-0000-0000-0000-0000000000a1'::uuid, 'created_by da pelada é quem criou');
select throws_ok(
  $$ insert into public.peladas (group_id, day) select id, '2026-12-16' from pgtap_g $$,
  '23505', null, 'só uma pelada por dia');
select pg_temp.logout();
-- b1 volta como jogador
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000b1' from pgtap_g;
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.peladas where group_id = (select id from pgtap_g)), 1, 'jogador vê a pelada');
select throws_ok(
  $$ insert into public.peladas (group_id, day) select id, '2026-12-23' from pgtap_g $$,
  '42501', null, 'jogador NÃO cria pelada');
delete from public.peladas where group_id = (select id from pgtap_g);
select pg_temp.logout();
select is((select count(*)::int from public.peladas where group_id = (select id from pgtap_g)), 1, 'jogador NÃO apaga pelada');
set local role anon;
select throws_ok($$ select * from public.peladas $$, '42501', null, 'anon não lê peladas');
reset role;
set local role postgres;

select * from finish();
rollback;
