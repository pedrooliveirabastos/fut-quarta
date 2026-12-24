-- Foto de perfil: bucket privado, cada um grava só a própria e só quem divide pelada vê.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(8);

-- a1 e a2 na mesma pelada · f1 de fora
insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('30000000-0000-0000-0000-0000000000' || s)::uuid, 'foto.' || s || '@test.invalid',
       json_build_object('display_name', 'Foto ' || s)::jsonb, 'authenticated', 'authenticated'
from unnest(array['a1','a2','f1']) s;
insert into public.groups (name, slug) values ('Grupo Foto', 'pgtap-foto');
insert into public.group_members (group_id, user_id, role)
select g.id, ('30000000-0000-0000-0000-0000000000' || s)::uuid, 'player'::public.group_role
from public.groups g, unnest(array['a1','a2']) s where g.slug = 'pgtap-foto';

create function pg_temp.login(s text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '30000000-0000-0000-0000-0000000000' || s, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

select is((select public from storage.buckets where id = 'avatares'), false, 'bucket é privado');

select pg_temp.login('a1');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('avatares', (select auth.uid())::text || '/96.jpg') $$, 'dono grava a própria foto');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatares', '30000000-0000-0000-0000-0000000000a2/96.jpg') $$, '42501', null, 'não grava a foto de outro');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatares', (select auth.uid())::text || '/outro.jpg') $$, '42501', null, 'só os dois nomes de arquivo');

select pg_temp.login('a2');
select is((select count(*)::int from storage.objects where bucket_id = 'avatares'), 1, 'quem divide pelada vê a foto');
select pg_temp.login('f1');
select is((select count(*)::int from storage.objects where bucket_id = 'avatares'), 0, 'quem é de fora NÃO vê a foto');

select pg_temp.login('a1');
select lives_ok($$ update public.profiles set avatar_v = 1 where id = (select auth.uid()) $$, 'dono sobe a versão da foto');
select pg_temp.login('a2');
update public.profiles set avatar_v = 9 where id = '30000000-0000-0000-0000-0000000000a1';
select is((select avatar_v from public.profiles where id = '30000000-0000-0000-0000-0000000000a1'), 1, 'não mexe na foto de outro');

select * from finish();
rollback;
