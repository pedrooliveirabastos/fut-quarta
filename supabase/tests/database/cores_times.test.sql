-- Cores dos times: paleta fechada, sem repetir cor e herdadas pelo dia novo.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(6);

insert into public.groups (id, name, slug) values ('20000000-0000-0000-0000-000000000001', 'Cores', 'cores-teste');
insert into public.peladas (id, group_id, day) values ('20000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-000000000001', '2030-01-01');

select is((select team_colors from public.peladas where id = '20000000-0000-0000-0000-0000000000a1'), '{}'::jsonb, 'começa sem cores escolhidas');

update public.peladas set team_colors = '{"1":"verde","2":"rosa"}' where id = '20000000-0000-0000-0000-0000000000a1';
select is((select team_colors->>'1' from public.peladas where id = '20000000-0000-0000-0000-0000000000a1'), 'verde', 'grava cor da paleta');

select throws_ok($$ update public.peladas set team_colors = '{"1":"neon"}' where id = '20000000-0000-0000-0000-0000000000a1' $$, '23514', null, 'cor fora da paleta');
select throws_ok($$ update public.peladas set team_colors = '{"9":"azul"}' where id = '20000000-0000-0000-0000-0000000000a1' $$, '23514', null, 'time que não existe');
select throws_ok($$ update public.peladas set team_colors = '{"1":"azul","2":"azul"}' where id = '20000000-0000-0000-0000-0000000000a1' $$, '23514', null, 'dois times não dividem a cor');

insert into public.peladas (id, group_id, day) values ('20000000-0000-0000-0000-0000000000a2', '20000000-0000-0000-0000-000000000001', '2030-01-08');
select is((select team_colors from public.peladas where id = '20000000-0000-0000-0000-0000000000a2'), '{"1":"verde","2":"rosa"}'::jsonb, 'dia novo herda as cores do último dia');

select * from finish();
rollback;
