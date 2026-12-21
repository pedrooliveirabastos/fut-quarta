-- system_admins_among: só o admin do sistema consulta quem é admin do sistema.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(3);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('30000000-0000-0000-0000-0000000000' || s)::uuid, 'lista.' || s || '@test.invalid',
       json_build_object('display_name', 'Lista ' || s)::jsonb, 'authenticated', 'authenticated'
from unnest(array['5a','b1']) s;
insert into private.system_admins values ('30000000-0000-0000-0000-00000000005a');

create function pg_temp.login(s text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', ('30000000-0000-0000-0000-0000000000' || s)::uuid, 'role', 'authenticated')::text, true);
  select set_config('role', 'authenticated', true);
$$;

select pg_temp.login('5a');
select is(
  array(select public.system_admins_among(array['30000000-0000-0000-0000-00000000005a', '30000000-0000-0000-0000-0000000000b1']::uuid[])),
  array['30000000-0000-0000-0000-00000000005a']::uuid[], 'admin do sistema vê quem é admin do sistema');

select pg_temp.login('b1');
select is(
  array(select public.system_admins_among(array['30000000-0000-0000-0000-00000000005a']::uuid[])),
  array[]::uuid[], 'jogador comum não descobre admins do sistema');

reset role;
select is((select count(*)::int from information_schema.routine_privileges
  where routine_name = 'system_admins_among' and grantee = 'anon'), 0, 'anon não executa');

select * from finish();
rollback;
