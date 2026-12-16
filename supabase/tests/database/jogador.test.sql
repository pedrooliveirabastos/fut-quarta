-- Jogador ativo e inativo: criar jogador, convite de primeiro acesso, ativação.
-- Transação com ROLLBACK em dados próprios.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(31);

-- 5a admin do sistema · a1 admin da pelada A · b1 jogador da A · d1 admin da pelada X
insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('50000000-0000-0000-0000-0000000000' || s)::uuid, 'jogador.' || s || '@test.invalid',
       json_build_object('display_name', 'Jogador Conta ' || s)::jsonb, 'authenticated', 'authenticated'
from unnest(array['5a','a1','b1','d1']) s;
insert into private.system_admins values ('50000000-0000-0000-0000-00000000005a');

insert into public.groups (id, name, slug) values
  ('50000000-0000-0000-0000-000000000001', 'Pelada Jogador A', 'pgtap-jogador-a'),
  ('50000000-0000-0000-0000-000000000002', 'Pelada Jogador X', 'pgtap-jogador-x');
insert into public.group_members (group_id, user_id, role) values
  ('50000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-0000000000a1', 'admin'),
  ('50000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-0000000000b1', 'player'),
  ('50000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-0000000000d1', 'admin');

create temp table t (k text primary key, v uuid);
create temp table tk (k text primary key, v text);
grant select, insert on t, tk to authenticated, service_role;
create function pg_temp.login(s text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '50000000-0000-0000-0000-0000000000' || s, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;
create function pg_temp.id(p text) returns uuid language sql stable as $$ select v from t where k = p $$;
create function pg_temp.tok(p text) returns text language sql stable as $$ select v from tk where k = p $$;
create function pg_temp.back(r text default 'postgres') returns void language sql as $$ select set_config('role', r, true) $$;

-- criar jogador ----------------------------------------------------------------------
select pg_temp.login('a1');
select lives_ok($$ insert into t values ('p', public.create_player('50000000-0000-0000-0000-000000000001', 'Zé da Silva Teste', 'ZeSilvaTeste')) $$,
  'admin da pelada cria jogador');
select is((select count(*)::int from public.profiles where id = pg_temp.id('p') and activated_at is null), 1,
  'jogador nasce inativo');
select is((select role::text from public.group_members where group_id = '50000000-0000-0000-0000-000000000001' and user_id = pg_temp.id('p')),
  'player', 'já vinculado à pelada como jogador');
select is((select name from public.athletes where group_id = '50000000-0000-0000-0000-000000000001' and user_id = pg_temp.id('p')),
  'ZeSilvaTeste', 'o atleta da pelada usa o apelido');

select throws_ok($$ select public.create_player('50000000-0000-0000-0000-000000000001', '  zé  DA silva teste ', 'OutroApelido') $$,
  '23505', null, 'nome não repete (acento, caixa e espaço)');
select throws_ok($$ select public.create_player('50000000-0000-0000-0000-000000000001', 'Outro Nome Teste', 'zesilvateste') $$,
  '23505', null, 'Joao e joao: apelido não repete');
select throws_ok($$ select public.create_player('50000000-0000-0000-0000-000000000001', 'Outro Nome Teste', 'Zésilvateste') $$,
  '23505', null, 'apelido também não repete com outro acento');
select throws_ok($$ select public.create_player('50000000-0000-0000-0000-000000000001', 'Outro Nome Teste', 'Ze Silva') $$,
  '23514', null, 'apelido não tem espaço');
select throws_ok($$ select public.create_player('50000000-0000-0000-0000-000000000001', 'Outro Nome Teste', 'ze_silva') $$,
  '23514', null, 'apelido não tem símbolo');
select throws_ok($$ select public.create_player('50000000-0000-0000-0000-000000000001', 'Outro Nome Teste', 'Jogador Conta a1') $$,
  '23514', null, 'apelido com espaço, mesmo igual a um nome, não vale');
select lives_ok($$ select public.create_player('50000000-0000-0000-0000-000000000001', 'Ana Acento Teste', 'Ánã2') $$,
  'apelido com acento e número vale');

select pg_temp.login('b1');
select throws_ok($$ select public.create_player('50000000-0000-0000-0000-000000000001', 'Intruso Teste', 'IntrusoTeste') $$,
  '42501', null, 'jogador NÃO cria jogador');
select pg_temp.login('d1');
select throws_ok($$ select public.create_player('50000000-0000-0000-0000-000000000001', 'Intruso Dois Teste', 'IntrusoDois') $$,
  '42501', null, 'admin de outra pelada NÃO cria jogador aqui');

-- convite de primeiro acesso --------------------------------------------------------------
select throws_ok($$ select public.create_player_invite(pg_temp.id('p')) $$, '42501', null,
  'admin de outra pelada NÃO gera link');
select pg_temp.login('b1');
select throws_ok($$ select public.create_player_invite(pg_temp.id('p')) $$, '42501', null, 'jogador NÃO gera link');

select pg_temp.login('a1');
select lives_ok($$ insert into tk values ('1', public.create_player_invite(pg_temp.id('p'))) $$, 'admin gera o link');
select is(char_length(pg_temp.tok('1')), 64, 'o token tem 64 caracteres');
select lives_ok($$ insert into tk values ('2', public.create_player_invite(pg_temp.id('p'))) $$, 'gera outro link');

select pg_temp.back();
select is((select count(*)::int from private.player_invites where user_id = pg_temp.id('p')), 1, 'só um link vivo por jogador');
select is((select count(*)::int from private.player_invites where token_hash = convert_to(pg_temp.tok('2'), 'UTF8')), 0,
  'o token em si não fica no banco');

-- quem abre o link (só o servidor, com a secret key) ---------------------------------------------
select pg_temp.login('a1');
select throws_ok($$ select * from public.player_invite_info(pg_temp.tok('2')) $$, '42501', null, 'a API não lê o convite');
select pg_temp.back('service_role');
select is((select nickname from public.player_invite_info(pg_temp.tok('2'))), 'ZeSilvaTeste', 'o servidor acha o jogador pelo link novo');
select is((select count(*)::int from public.player_invite_info(pg_temp.tok('1'))), 0, 'o link antigo não vale mais');
select pg_temp.back();
update private.player_invites set expires_at = now() - interval '1 minute' where user_id = pg_temp.id('p');
select pg_temp.back('service_role');
select is((select count(*)::int from public.player_invite_info(pg_temp.tok('2'))), 0, 'link vencido não vale');
select pg_temp.back();
update private.player_invites set expires_at = now() + interval '1 day' where user_id = pg_temp.id('p');

-- o jogador inativo pode ser levado para outra pelada --------------------------------------------
select pg_temp.login('d1');
select is((select count(*)::int from public.users_to_add('50000000-0000-0000-0000-000000000002', 'zesilvateste')), 1,
  'o admin de outra pelada acha o jogador pela busca');
select lives_ok($$ insert into public.group_members (group_id, user_id) values ('50000000-0000-0000-0000-000000000002', pg_temp.id('p')) $$,
  'e o vincula à pelada dele');
select pg_temp.back();
select is((select count(*)::int from public.athletes where user_id = pg_temp.id('p')), 2, 'um atleta por pelada, o mesmo jogador');

-- ativação: a conta nasce com o id do perfil -------------------------------------------------------
select pg_temp.back();
select lives_ok($$ insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values (pg_temp.id('p'), 'jogador.p@test.invalid', '{"display_name":"Qualquer Coisa"}'::jsonb, 'authenticated', 'authenticated') $$,
  'a conta é criada com o id do jogador');
select is((select display_name || '/' || nickname from public.profiles where id = pg_temp.id('p')), 'Zé da Silva Teste/ZeSilvaTeste',
  'o perfil continua o mesmo, com nome e apelido');
select is((select count(*)::int from public.profiles where activated_at is not null and id = pg_temp.id('p'))
  + (select count(*)::int from private.player_invites where user_id = pg_temp.id('p')), 1, 'vira ativo e o convite some');

select pg_temp.login('a1');
select throws_ok($$ select public.create_player_invite(pg_temp.id('p')) $$, '23514', null, 'jogador ativo não ganha link');

select * from finish();
rollback;
