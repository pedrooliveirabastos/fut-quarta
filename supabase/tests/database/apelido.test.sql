-- Login pelo apelido e convidado com nome de conta. Transação com ROLLBACK.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(8);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('40000000-0000-0000-0000-0000000000' || s)::uuid, 'apelido.' || s || '@test.invalid',
       json_build_object('display_name', n)::jsonb, 'authenticated', 'authenticated'
from (values ('a1', 'Fulano Silva Teste'), ('b1', 'Beltrano Teste')) v(s, n);
update public.profiles set nickname = 'Fulaninho Teste' where id = '40000000-0000-0000-0000-0000000000a1';

select is(public.login_email('  fulaninho TESTE '), 'apelido.a1@test.invalid', 'entra pelo apelido');
select is(public.login_email('Fulano Silva Teste'), 'apelido.a1@test.invalid', 'continua entrando pelo nome');
select is(public.login_email('Ninguem Teste'), null, 'nome desconhecido não acha conta');
select throws_ok($$ update public.profiles set display_name = 'fulaninho teste' where id = '40000000-0000-0000-0000-0000000000b1' $$,
  '23505', null, 'nome não pode ser o apelido de outro');
select throws_ok($$ update public.profiles set nickname = 'Fulano Silva Teste' where id = '40000000-0000-0000-0000-0000000000b1' $$,
  '23505', null, 'apelido não pode ser o nome de outro');

insert into public.groups (id, name, slug) values ('40000000-0000-0000-0000-000000000001', 'Pelada Apelido', 'pelada-apelido');
select throws_ok($$ insert into public.athletes (group_id, name, is_guest)
  values ('40000000-0000-0000-0000-000000000001', 'FULANINHO teste', true) $$, 'FQ001', null, 'convidado não usa apelido de conta');
select throws_ok($$ insert into public.athletes (group_id, name, is_guest)
  values ('40000000-0000-0000-0000-000000000001', 'Beltrano Teste', true) $$, 'FQ001', null, 'nem nome de conta');
select lives_ok($$ insert into public.athletes (group_id, name, is_guest)
  values ('40000000-0000-0000-0000-000000000001', 'Visitante Teste', true) $$, 'convidado de fora entra normalmente');

select * from finish();
rollback;
