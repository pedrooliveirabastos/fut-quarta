-- Segurança e regras da jornada. Transação com ROLLBACK em grupo isolado.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(34);

-- a1 admin · b1, b2 jogadores presentes · b3 membro que NÃO foi · f1 de fora do grupo
insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('10000000-0000-0000-0000-0000000000' || s)::uuid, 'jornada.' || s || '@test.invalid',
       json_build_object('display_name', 'Jornada ' || s)::jsonb, 'authenticated', 'authenticated'
from unnest(array['a1','b1','b2','b3','f1']) s;
insert into public.groups (name, slug) values ('Grupo Jornada', 'pgtap-jornada');
insert into public.group_members (group_id, user_id, role)
select g.id, ('10000000-0000-0000-0000-0000000000' || s)::uuid,
       case when s = 'a1' then 'admin' else 'player' end::public.group_role
from public.groups g, unnest(array['a1','b1','b2','b3']) s where g.slug = 'pgtap-jornada';

create temp table t (k text primary key, v uuid);
grant select, insert on t to authenticated, anon;
insert into t select 'group', id from public.groups where slug = 'pgtap-jornada';
insert into t select right(user_id::text, 2), id from public.athletes where group_id = (select v from t where k = 'group');

create function pg_temp.login(s text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || s, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;
create function pg_temp.id(p text) returns uuid language sql stable as $$ select v from t where k = p $$;
create function pg_temp.logout() returns void language sql as $$ select set_config('role', 'postgres', true) $$;

select is((select count(*)::int from public.athletes where group_id = pg_temp.id('group')), 4, 'cada membro vira atleta');

-- admin monta a pelada
select pg_temp.login('a1');
select lives_ok($$ insert into t values ('novo', public.create_player(pg_temp.id('group'), 'Jogador Zé', 'JogadorZe')) $$, 'admin cria jogador');
insert into t select 'guest', id from public.athletes where group_id = pg_temp.id('group') and user_id = pg_temp.id('novo');
insert into public.peladas (group_id, day) values (pg_temp.id('group'), '2026-12-16');
insert into t select 'pelada', id from public.peladas where group_id = pg_temp.id('group');
select lives_ok($$
  insert into public.pelada_players (pelada_id, athlete_id, is_goalkeeper, team_no) values
    (pg_temp.id('pelada'), pg_temp.id('a1'), false, 1),
    (pg_temp.id('pelada'), pg_temp.id('b1'), false, 1),
    (pg_temp.id('pelada'), pg_temp.id('b2'), false, 2),
    (pg_temp.id('pelada'), pg_temp.id('guest'), true, null)
$$, 'admin monta a presença');
update public.peladas set team_count = 2 where id = pg_temp.id('pelada');

-- jogador não mexe em nada
select pg_temp.login('b1');
select throws_ok($$ select public.create_player(pg_temp.id('group'), 'Intruso Teste', 'IntrusoTeste') $$, '42501', null, 'jogador NÃO cria jogador');
select throws_ok($$ insert into public.pelada_players (pelada_id, athlete_id) values (pg_temp.id('pelada'), pg_temp.id('b3')) $$, '42501', null, 'jogador NÃO altera presença');
select throws_ok($$ select public.start_game(pg_temp.id('pelada'), 1::smallint, 2::smallint) $$, '23514', null, 'jogador NÃO começa partida');

-- partida ao vivo
select pg_temp.login('a1');
select lives_ok($$ insert into t values ('game', public.start_game(pg_temp.id('pelada'), 1::smallint, 2::smallint)) $$, 'admin começa partida');
select is((select goal_limit::int from public.games where id = pg_temp.id('game')), 3, 'primeira partida usa o limite de 3 gols');
select is((select count(*)::int from public.game_players where game_id = pg_temp.id('game')), 4, 'times e goleiro entram na partida');
select throws_ok($$ select public.start_game(pg_temp.id('pelada'), 1::smallint, 2::smallint) $$, '23505', null, 'só uma partida em andamento');
insert into public.game_events (game_id, kind, team_no, athlete_id, assist_id)
values (pg_temp.id('game'), 'goal', 1, pg_temp.id('b1'), pg_temp.id('a1'));
select throws_ok($$ select public.close_pelada(pg_temp.id('pelada')) $$, '23514', null, 'não encerra pelada com partida rolando');
select pg_temp.login('b1');
select throws_ok($$ insert into public.game_events (game_id, kind, team_no, athlete_id) values (pg_temp.id('game'), 'goal', 2, pg_temp.id('b1')) $$, '42501', null, 'jogador NÃO marca gol');
select pg_temp.login('a1');
select public.end_game(pg_temp.id('game'));
select is((select stays::int from public.games where id = pg_temp.id('game')), 1, 'quem ganha fica');

select results_eq(
  $$ select wins, losses, goals, assists from public.athlete_stats(pg_temp.id('group')) where athlete_id = pg_temp.id('b1') $$,
  $$ values (1, 0, 1, 0) $$, 'estatística de quem venceu');
select results_eq(
  $$ select games, field_games, wins, clean_sheets from public.athlete_stats(pg_temp.id('group')) where athlete_id = pg_temp.id('guest') $$,
  $$ values (1, 0, 0, 1) $$, 'goleiro sem levar gol ganha clean sheet, mas não vitória');

-- votação
select pg_temp.login('b1');
select throws_ok($$ insert into public.votes (pelada_id, voter_id, category, athlete_id) values (pg_temp.id('pelada'), auth.uid(), 'mvp', pg_temp.id('a1')) $$, '42501', null, 'não vota antes de encerrar');
select pg_temp.login('a1');
select public.close_pelada(pg_temp.id('pelada'));
select pg_temp.login('b1');
select lives_ok($$ insert into public.votes (pelada_id, voter_id, category, athlete_id) values (pg_temp.id('pelada'), auth.uid(), 'bagre', pg_temp.id('guest')) $$, 'quem jogou vota, inclusive em jogador sem conta');
select throws_ok($$ insert into public.votes (pelada_id, voter_id, category, athlete_id) values (pg_temp.id('pelada'), auth.uid(), 'mvp', pg_temp.id('b1')) $$, '42501', null, 'não vota em si mesmo');
select throws_ok($$ insert into public.votes (pelada_id, voter_id, category, athlete_id) values (pg_temp.id('pelada'), '10000000-0000-0000-0000-0000000000a1', 'mvp', pg_temp.id('b2')) $$, '42501', null, 'não vota em nome de outro');
select throws_ok($$ insert into public.votes (pelada_id, voter_id, category, athlete_id) values (pg_temp.id('pelada'), auth.uid(), 'bagre', pg_temp.id('b2')) $$, '23505', null, 'o voto é único: não vota duas vezes na mesma categoria');
select throws_ok($$ delete from public.votes $$, '42501', null, 'o voto não se apaga nem se troca');
select pg_temp.login('b3');
select throws_ok($$ insert into public.votes (pelada_id, voter_id, category, athlete_id) values (pg_temp.id('pelada'), auth.uid(), 'mvp', pg_temp.id('b1')) $$, '42501', null, 'quem não foi NÃO vota');
select is((select count(*)::int from public.voting_progress(pg_temp.id('pelada'))), 0, 'quem não é admin NÃO acompanha a votação');
select pg_temp.login('a1');
select is((select count(*)::int from public.votes), 0, 'voto é secreto, até para o admin');
select is((select voted from public.voting_progress(pg_temp.id('pelada'))), 1, 'admin vê quantos já votaram, só o número');
select is((select count(*)::int from public.awards(pg_temp.id('group')) where award = 'bagre'), 0, 'resultado escondido com a votação aberta');
update public.peladas set voting_closes_at = now() where id = pg_temp.id('pelada');
select results_eq(
  $$ select athlete_id, award from public.awards(pg_temp.id('group')) order by award $$,
  $$ values (pg_temp.id('b1'), 'artilheiro'), (pg_temp.id('guest'), 'bagre'), (pg_temp.id('a1'), 'garcom') $$,
  'prêmios depois de fechar a votação');
select pg_temp.login('f1');
select is((select count(*)::int from public.awards(pg_temp.id('group'))), 0, 'quem é de fora NÃO vê prêmios');
select is((select count(*)::int from public.games where pelada_id = pg_temp.id('pelada')), 0, 'quem é de fora NÃO vê partidas');

-- celular: dono e admin
select pg_temp.login('b1');
insert into public.profile_phones (user_id, phone) values (auth.uid(), '(61) 99999-0000');
select lives_ok($$
  insert into public.profile_phones (user_id, phone) values (auth.uid(), '(61) 98888-0000')
  on conflict (user_id) do update set user_id = excluded.user_id, phone = excluded.phone
$$, 'dono atualiza o próprio celular');
select throws_ok($$ update public.profile_phones set user_id = '10000000-0000-0000-0000-0000000000b2' $$, '42501', null, 'dono NÃO passa o celular para outra pessoa');
select pg_temp.login('b2');
select is((select count(*)::int from public.profile_phones), 0, 'outro jogador NÃO vê o celular');
select pg_temp.login('a1');
select is((select count(*)::int from public.profile_phones), 1, 'admin vê o celular');
select pg_temp.logout();

set local role anon;
select throws_ok($$ select * from public.athletes $$, '42501', null, 'anon não lê atletas');
reset role;
set local role postgres;

select * from finish();
rollback;
