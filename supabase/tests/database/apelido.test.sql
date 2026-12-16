-- Login pelo apelido e regras do apelido. Transação com ROLLBACK.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('40000000-0000-0000-0000-0000000000' || s)::uuid, 'apelido.' || s || '@test.invalid',
       json_build_object('display_name', n)::jsonb, 'authenticated', 'authenticated'
from (values ('a1', 'Fulano Silva Teste'), ('b1', 'Beltrano Teste')) v(s, n);
update public.profiles set nickname = 'FulaninhoTeste' where id = '40000000-0000-0000-0000-0000000000a1';

select is(public.login_email('  fulaninhoteste '), 'apelido.a1@test.invalid', 'entra pelo apelido');
select is(public.login_email('Fulano Silva Teste'), 'apelido.a1@test.invalid', 'continua entrando pelo nome');
select is(public.login_email('Ninguem Teste'), null, 'nome desconhecido não acha conta');
select throws_ok($$ update public.profiles set display_name = 'fulaninhoteste' where id = '40000000-0000-0000-0000-0000000000b1' $$,
  '23505', null, 'nome não pode ser o apelido de outro');
select throws_ok($$ update public.profiles set nickname = 'Fulano Silva Teste' where id = '40000000-0000-0000-0000-0000000000b1' $$,
  '23505', null, 'apelido não pode ser o nome de outro');
select throws_ok($$ update public.profiles set nickname = 'Beltrano Teste' where id = '40000000-0000-0000-0000-0000000000b1' $$,
  '23514', null, 'apelido não tem espaço');

-- o apelido é um username: letras (com acento) e números, sem símbolo, sem repetir
select lives_ok($$ update public.profiles set nickname = 'João10' where id = '40000000-0000-0000-0000-0000000000b1' $$,
  'apelido aceita acento e número');
select throws_ok($$ update public.profiles set nickname = 'joao_10' where id = '40000000-0000-0000-0000-0000000000b1' $$,
  '23514', null, 'apelido não aceita símbolo');
select throws_ok($$ update public.profiles set nickname = 'a' where id = '40000000-0000-0000-0000-0000000000b1' $$,
  '23514', null, 'apelido tem pelo menos 2 caracteres');
select throws_ok($$ update public.profiles set nickname = 'JOAO10' where id = '40000000-0000-0000-0000-0000000000a1' $$,
  '23505', null, 'Joao e joao são o mesmo apelido');
select throws_ok($$ update public.profiles set nickname = 'Fulano' || chr(32) || 'Silva' where id = '40000000-0000-0000-0000-0000000000b1' $$,
  '23514', null, 'espaço escondido também não vale');

-- conta nova: o apelido nasce do nome, sem espaço
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values ('40000000-0000-0000-0000-0000000000c1', 'apelido.c1@test.invalid', '{"display_name":"Ciclano de Tal"}'::jsonb, 'authenticated', 'authenticated');
select is((select nickname from public.profiles where id = '40000000-0000-0000-0000-0000000000c1'), 'CiclanodeTal',
  'apelido da conta nova nasce do nome, sem espaço');

select * from finish();
rollback;
