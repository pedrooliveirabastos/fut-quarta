-- Editar jogador sem conta e cancelar link de primeiro acesso. Transação com ROLLBACK.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(16);

-- 5a admin do sistema · a1 admin da pelada A · b1 jogador da A · d1 admin da pelada D
insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('51000000-0000-0000-0000-0000000000' || s)::uuid, 'edicao.' || s || '@test.invalid',
       json_build_object('display_name', 'Edicao Conta ' || s)::jsonb, 'authenticated', 'authenticated'
from unnest(array['5a','a1','b1','d1']) s;
insert into private.system_admins values ('51000000-0000-0000-0000-00000000005a');
insert into public.groups (id, name, slug) values
  ('51000000-0000-0000-0000-000000000001', 'Pelada Edicao A', 'pgtap-edicao-a'),
  ('51000000-0000-0000-0000-000000000002', 'Pelada Edicao D', 'pgtap-edicao-d');
insert into public.group_members (group_id, user_id, role) values
  ('51000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-0000000000a1', 'admin'),
  ('51000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-0000000000b1', 'player'),
  ('51000000-0000-0000-0000-000000000002', '51000000-0000-0000-0000-0000000000d1', 'admin');

create temp table t (k text primary key, v uuid);
create temp table tk (k text primary key, v text);
grant select, insert on t, tk to authenticated, service_role;
create function pg_temp.login(s text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '51000000-0000-0000-0000-0000000000' || s, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;
create function pg_temp.id(p text) returns uuid language sql stable as $$ select v from t where k = p $$;
create function pg_temp.back() returns void language sql as $$ select set_config('role', 'postgres', true) $$;

select pg_temp.login('a1');
insert into t values ('p', public.create_player('51000000-0000-0000-0000-000000000001', 'Nome Errado Teste', 'NomeErrado'));
insert into t values ('q', public.create_player('51000000-0000-0000-0000-000000000001', 'Outro Jogador Teste', 'OutroJogador'));

-- editar ------------------------------------------------------------------------------------------
select lives_ok($$ select public.update_player(pg_temp.id('p'), '  Nome   Certo Teste ', 'NomeCerto') $$, 'admin corrige nome e apelido');
select is((select display_name || '/' || nickname from public.profiles where id = pg_temp.id('p')), 'Nome Certo Teste/NomeCerto',
  'o perfil mudou, sem espaço sobrando');
select is((select name from public.athletes where user_id = pg_temp.id('p')), 'NomeCerto', 'o atleta da pelada acompanha o apelido');
select lives_ok($$ select public.update_player(pg_temp.id('p'), 'Nome Certo Teste', 'nomecerto') $$, 'repetir o próprio apelido, só trocando a caixa, vale');
select throws_ok($$ select public.update_player(pg_temp.id('p'), 'Nome Certo Teste', 'OUTROjogador') $$, '23505', null, 'não usa o apelido de outro');
select throws_ok($$ select public.update_player(pg_temp.id('p'), 'outro jogador teste', 'NomeCerto') $$, '23505', null, 'não usa o nome de outro');
select throws_ok($$ select public.update_player(pg_temp.id('p'), 'Nome Certo Teste', 'Nome Certo') $$, '23514', null, 'apelido sem espaço');
select pg_temp.login('b1');
select throws_ok($$ select public.update_player(pg_temp.id('p'), 'Hackeado Teste', 'Hackeado') $$, '42501', null, 'jogador NÃO edita');
select pg_temp.login('d1');
select throws_ok($$ select public.update_player(pg_temp.id('p'), 'Hackeado Teste', 'Hackeado') $$, '42501', null, 'admin de outra pelada NÃO edita');

-- links ---------------------------------------------------------------------------------------------
select pg_temp.login('a1');
select is((select count(*)::int from public.invited_players(array[pg_temp.id('p')])), 0, 'sem link, não aparece como convidado');
insert into tk values ('1', public.create_player_invite(pg_temp.id('p')));
select is((select count(*)::int from public.invited_players(array[pg_temp.id('p'), pg_temp.id('q')])), 1, 'com link, aparece');
select pg_temp.login('d1');
select is((select count(*)::int from public.invited_players(array[pg_temp.id('p')])), 0, 'admin de outra pelada NÃO vê o link');
select throws_ok($$ select public.revoke_player_invite(pg_temp.id('p')) $$, '42501', null, 'admin de outra pelada NÃO cancela');
select pg_temp.login('a1');
select lives_ok($$ select public.revoke_player_invite(pg_temp.id('p')) $$, 'admin cancela o link');
select is((select count(*)::int from public.invited_players(array[pg_temp.id('p')])), 0, 'o link some');

-- depois de ativo, só o dono edita
select pg_temp.back();
insert into auth.users (id, email, aud, role) values (pg_temp.id('p'), 'edicao.p@test.invalid', 'authenticated', 'authenticated');
select pg_temp.login('a1');
select throws_ok($$ select public.update_player(pg_temp.id('p'), 'Nome Certo Teste', 'NomeCerto') $$, '23514', null, 'jogador com conta NÃO é editado pelo admin');

select * from finish();
rollback;
