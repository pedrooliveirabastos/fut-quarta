-- Quem recebe cada notificação, e só uma vez. Transação com ROLLBACK.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(18);

-- a1 admin que joga · b1 jogador · c1 da pelada, não jogou
insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('30000000-0000-0000-0000-0000000000' || s)::uuid, 'push.' || s || '@test.invalid',
       json_build_object('display_name', 'Push ' || s)::jsonb, 'authenticated', 'authenticated'
from unnest(array['a1','b1','c1']) s;

create function pg_temp.uid(s text) returns uuid language sql immutable as $$
  select ('30000000-0000-0000-0000-0000000000' || s)::uuid
$$;
create function pg_temp.login(s text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid(s), 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

insert into public.groups (id, name, slug) values ('30000000-0000-0000-0000-000000000001', 'Pelada Push', 'pelada-push');
insert into public.group_members (group_id, user_id, role)
select '30000000-0000-0000-0000-000000000001', pg_temp.uid(s), r::public.group_role
from (values ('a1', 'admin'), ('b1', 'player'), ('c1', 'player')) v(s, r);
insert into public.peladas (id, group_id, day) values
  ('30000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', current_date);
insert into public.pelada_players (pelada_id, athlete_id)
select '30000000-0000-0000-0000-000000000002', id from public.athletes
where user_id in (pg_temp.uid('a1'), pg_temp.uid('b1'));

select pg_temp.login('a1');
select throws_ok($$ select public.save_push_subscription('https://exemplo.com/x', 'k', 'a') $$, '23514', null,
  'endereço fora dos serviços de push é recusado');
select lives_ok($$ select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/a1', 'k', 'a') $$,
  'usuário inscreve o aparelho');
select throws_ok($$ select * from public.push_subscriptions $$, '42501', null, 'ninguém lista os aparelhos');
select throws_ok($$ select * from public.claim_notifications() $$, '42501', null, 'só o servidor busca os envios');
select pg_temp.login('b1');
select public.save_push_subscription('https://web.push.apple.com/b1', 'k', 'a');
select pg_temp.login('c1');
select public.save_push_subscription('https://web.push.apple.com/c1', 'k', 'a');

set local role postgres;
select is_empty($$ select * from public.claim_notifications() $$, 'dia aberto não notifica');
update public.peladas set status = 'closed', voting_closes_at = now() + interval '24 hours'
where id = '30000000-0000-0000-0000-000000000002';

select results_eq(
  $$ select endpoint, kind from public.claim_notifications() order by endpoint $$,
  $$ values ('https://fcm.googleapis.com/fcm/send/a1', 'votacao_aberta'), ('https://web.push.apple.com/b1', 'votacao_aberta') $$,
  'encerrou: avisa quem jogou, inclusive o admin, e não quem ficou de fora');
select is_empty($$ select * from public.claim_notifications() $$, 'não repete o aviso');

-- a1 vota nas duas; b1 só no MVP
insert into public.votes (pelada_id, voter_id, category, athlete_id)
select '30000000-0000-0000-0000-000000000002', pg_temp.uid(v.voter), v.category, a.id
from (values ('a1', 'mvp', 'b1'), ('a1', 'bagre', 'b1'), ('b1', 'mvp', 'a1')) v(voter, category, target)
join public.athletes a on a.user_id = pg_temp.uid(v.target);
select is_empty($$ select * from public.claim_notifications() $$, 'com mais de 2 horas não há lembrete');

update public.peladas set voting_closes_at = now() + interval '110 minutes'
where id = '30000000-0000-0000-0000-000000000002';
select results_eq(
  $$ select endpoint, kind, voted_mvp, voted_bagre from public.claim_notifications() $$,
  $$ values ('https://web.push.apple.com/b1', 'votacao_acabando', true, false) $$,
  'faltando 2 horas, só quem não votou em tudo');
select is_empty($$ select * from public.claim_notifications() $$, 'não repete o lembrete');

update public.peladas set voting_closes_at = now() where id = '30000000-0000-0000-0000-000000000002';
delete from public.notifications_sent;
select is_empty($$ select * from public.claim_notifications() $$, 'votação encerrada não notifica');

-- o aparelho muda de dono quando outra conta entra nele
select pg_temp.login('c1');
select public.save_push_subscription('https://web.push.apple.com/b1', 'k', 'a');
set local role postgres;
select is((select user_id from public.push_subscriptions where endpoint = 'https://web.push.apple.com/b1'),
  pg_temp.uid('c1'), 'aparelho passa para quem logou');
select pg_temp.login('b1');
select public.delete_push_subscription('https://web.push.apple.com/b1');
set local role postgres;
select is((select count(*)::int from public.push_subscriptions where endpoint = 'https://web.push.apple.com/b1'), 1,
  'ninguém remove o aparelho dos outros');

-- aviso de início: o admin confirma a lista do dia aberto
insert into public.peladas (id, group_id, day) values
  ('30000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', current_date + 1);
insert into public.pelada_players (pelada_id, athlete_id)
select '30000000-0000-0000-0000-000000000003', id from public.athletes
where user_id in (pg_temp.uid('a1'), pg_temp.uid('c1'));
select results_eq(
  $$ select endpoint from public.claim_day_start('30000000-0000-0000-0000-000000000003') order by endpoint $$,
  $$ values ('https://fcm.googleapis.com/fcm/send/a1'), ('https://web.push.apple.com/b1'), ('https://web.push.apple.com/c1') $$,
  'confirmar a lista avisa quem está nela e tem aparelho (um aviso por aparelho)');
select is_empty($$ select * from public.claim_day_start('30000000-0000-0000-0000-000000000003') $$,
  'confirmar de novo não repete o aviso');
insert into public.pelada_players (pelada_id, athlete_id)
select '30000000-0000-0000-0000-000000000003', id from public.athletes where user_id = pg_temp.uid('b1');
select is_empty($$ select * from public.claim_day_start('30000000-0000-0000-0000-000000000003') $$,
  'quem entrou depois e não tem aparelho não gera aviso');
select is_empty($$ select * from public.claim_day_start('30000000-0000-0000-0000-000000000002') $$,
  'dia encerrado não recebe aviso de início');
select pg_temp.login('a1');
select throws_ok($$ select * from public.claim_day_start('30000000-0000-0000-0000-000000000003') $$, '42501', null,
  'só o servidor busca os envios de início');
set local role postgres;

select * from finish();
rollback;
