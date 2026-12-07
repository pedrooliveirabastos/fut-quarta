-- Testes de segurança (RLS) — rode com:  npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- ---------------------------------------------------------------------------
-- Cenário: admin, jogador A, jogador B (todos no grupo padrão).
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@test.com', '{"display_name":"Admin"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b1', 'a@test.com',     '{"display_name":"Jogador A"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'b@test.com',     '{"display_name":"Jogador B"}', 'authenticated', 'authenticated');

select private.bootstrap_admin('admin@test.com');

-- 1-3: trigger de cadastro
select is((select count(*)::int from public.profiles), 3, 'cadastro cria perfil');
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'), 'Jogador A', 'perfil usa o nome informado');
select is(
  (select role::text from public.group_members where user_id = '00000000-0000-0000-0000-0000000000b1'),
  'player', 'novo usuário entra como jogador');

-- e-mail único (garantido pelo Auth)
select throws_ok(
  $$ insert into auth.users (id, email, aud, role) values (gen_random_uuid(), 'a@test.com', 'authenticated', 'authenticated') $$,
  '23505', null, 'não permite dois usuários com o mesmo e-mail');

-- helpers para trocar de usuário
create function pg_temp.login(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;
create function pg_temp.mid() returns uuid language sql stable as $$
  select id from public.matches order by created_at limit 1;
$$;
create function pg_temp.logout() returns void language sql as $$
  select set_config('role', 'postgres', true);
$$;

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

select is((select count(*)::int from public.profiles), 3, 'jogador vê colegas do grupo');

select throws_ok(
  $$ insert into public.matches (group_id, played_at) select id, now() from public.groups $$,
  '42501', null, 'jogador NÃO cria partida');

-- tentar se promover: o update não afeta linha nenhuma (RLS) => continua player
update public.group_members set role = 'admin' where user_id = '00000000-0000-0000-0000-0000000000b1';
select pg_temp.logout();
select is(
  (select role::text from public.group_members where user_id = '00000000-0000-0000-0000-0000000000b1'),
  'player', 'jogador NÃO consegue virar admin');

-- não pode editar perfil de outro
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
update public.profiles set display_name = 'Hackeado' where id = '00000000-0000-0000-0000-0000000000b2';
select pg_temp.logout();
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-0000000000b2'),
  'Jogador B', 'jogador NÃO edita perfil de outro');

-- ---------------------------------------------------------------------------
-- Admin cria partida e escala A e B
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select lives_ok(
  $$ insert into public.matches (group_id, played_at, location)
     select id, now(), 'Quadra' from public.groups $$,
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
  $$ update public.player_stats set goals = 99 where user_id = '00000000-0000-0000-0000-0000000000b1' $$,
  '23514', null, 'limite de gols validado no banco');

-- ---------------------------------------------------------------------------
-- Partida fechada: jogador não altera mais; admin sim
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
update public.matches set status = 'closed' where id = pg_temp.mid();

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
update public.player_stats set goals = 7 where user_id = '00000000-0000-0000-0000-0000000000b1';
select pg_temp.logout();
select is((select goals::int from public.player_stats where user_id = '00000000-0000-0000-0000-0000000000b1'),
  3, 'jogador NÃO edita estatística com partida fechada');

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
update public.player_stats set goals = 4 where user_id = '00000000-0000-0000-0000-0000000000b1';
select pg_temp.logout();
select is((select goals::int from public.player_stats where user_id = '00000000-0000-0000-0000-0000000000b1'),
  4, 'admin corrige estatística mesmo com partida fechada');

-- ---------------------------------------------------------------------------
-- Papéis
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select throws_ok(
  $$ update public.group_members set role = 'player' where user_id = '00000000-0000-0000-0000-0000000000a1' $$,
  '23514', null, 'último admin não pode se rebaixar');
select lives_ok(
  $$ update public.group_members set role = 'admin' where user_id = '00000000-0000-0000-0000-0000000000b2' $$,
  'admin promove outro jogador');
select pg_temp.logout();

-- Funções privadas não são chamáveis por usuários
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select throws_ok($$ select private.bootstrap_admin('a@test.com') $$, '42501', null,
  'jogador NÃO executa bootstrap_admin');
select pg_temp.logout();

-- Todas as tabelas públicas têm RLS ligado
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0, 'todas as tabelas do schema public têm RLS');

select * from finish();
rollback;
