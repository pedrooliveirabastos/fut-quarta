-- =============================================================================
-- Hierarquia: pelada → dia de fut → partida.
--
-- Nomes no banco (mantidos para não reescrever tudo):
--   groups  = PELADA (o grupo que joga junto)
--   peladas = DIA DE FUT de uma pelada
--   games   = partida
--
-- Papéis: admin do sistema (cria peladas e usuários, vê e administra todas)
-- e, por pelada, group_members.role (admin ou jogador).
-- =============================================================================

-- Admin do sistema ----------------------------------------------------------------
-- Fica no schema privado: ninguém lê nem escreve pela API.
create table private.system_admins (
  user_id uuid primary key references public.profiles (id) on delete cascade
);
alter table private.system_admins enable row level security;
revoke all on private.system_admins from public, anon, authenticated;

create function public.is_system_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.system_admins s where s.user_id = (select auth.uid()));
$$;
revoke all on function public.is_system_admin() from public, anon;
grant execute on function public.is_system_admin() to authenticated;

-- O admin do sistema passa em todas as checagens de membro e de admin.
create or replace function private.is_group_member(p_group_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_system_admin() or exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_group_admin(p_group_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_system_admin() or exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = (select auth.uid()) and gm.role = 'admin'
  );
$$;

create or replace function private.shares_group_with(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_system_admin() or exists (
    select 1
    from public.group_members a
    join public.group_members b on b.group_id = a.group_id
    where a.user_id = (select auth.uid()) and b.user_id = p_user_id
  );
$$;

create or replace function private.is_admin_of_user(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_system_admin() or exists (
    select 1 from public.group_members a
    join public.group_members b on b.group_id = a.group_id
    where a.user_id = (select auth.uid()) and a.role = 'admin' and b.user_id = p_user_id
  );
$$;

-- "private.bootstrap_admin" passa a criar o admin do sistema (que também é admin
-- da pelada padrão). Só roda pelo SQL Editor.
create or replace function private.bootstrap_admin(p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_group uuid;
begin
  select u.id into v_user from auth.users u where lower(u.email) = lower(btrim(p_email));
  if v_user is null then
    raise exception 'Usuário % não encontrado. Crie a conta pelo site primeiro.', p_email;
  end if;
  insert into private.system_admins (user_id) values (v_user) on conflict do nothing;
  select g.id into v_group from public.groups g where g.is_default limit 1;
  if v_group is not null then
    insert into public.group_members (group_id, user_id, role)
    values (v_group, v_user, 'admin')
    on conflict (group_id, user_id) do update set role = 'admin';
  end if;
end;
$$;

-- Peladas -------------------------------------------------------------------------
create unique index groups_name_key on public.groups (private.name_key(name));

-- Só o admin do sistema cria; quem cria já entra como admin.
create function public.create_group(p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not public.is_system_admin() then
    raise exception 'Só o admin do sistema cria peladas' using errcode = '42501';
  end if;
  insert into public.groups (name, slug)
  values (btrim(p_name), 'p-' || replace(gen_random_uuid()::text, '-', ''))
  returning id into v_id;
  insert into public.group_members (group_id, user_id, role) values (v_id, (select auth.uid()), 'admin');
  return v_id;
end;
$$;
revoke all on function public.create_group(text) from public, anon;
grant execute on function public.create_group(text) to authenticated;

-- Membros: o admin da pelada vincula quem já tem conta.
grant insert (group_id, user_id) on public.group_members to authenticated;
create policy "group_members: admin vincula"
  on public.group_members for insert to authenticated
  with check (private.is_group_admin(group_id));

-- Contas que ainda não estão na pelada (só para o admin dela; sem e-mail).
create function public.users_to_add(p_group_id uuid, p_search text default '', p_limit int default 10)
returns table (user_id uuid, display_name text, nickname text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name, p.nickname
  from public.profiles p
  where private.is_group_admin(p_group_id)
    and not exists (select 1 from public.group_members gm where gm.group_id = p_group_id and gm.user_id = p.id)
    and (
      strpos(private.name_key(p.display_name), private.name_key(coalesce(p_search, ''))) > 0
      or strpos(private.name_key(p.nickname), private.name_key(coalesce(p_search, ''))) > 0
    )
  order by private.name_key(p.display_name)
  limit least(greatest(p_limit, 0), 500);
$$;
revoke all on function public.users_to_add(uuid, text, int) from public, anon;
grant execute on function public.users_to_add(uuid, text, int) to authenticated;

-- Cadastro ------------------------------------------------------------------------
-- Conta nova não entra em pelada nenhuma, e o nome não pode ser o nome nem o
-- apelido de outra pessoa.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_given text;
begin
  v_given := nullif(btrim(coalesce(
    new.raw_user_meta_data ->> 'display_name',
    new.raw_user_meta_data ->> 'full_name',   -- Google (futuro)
    new.raw_user_meta_data ->> 'name'
  )), '');
  v_name := btrim(left(replace(coalesce(v_given, split_part(new.email, '@', 1)), '@', ''), 40));
  if char_length(v_name) < 2 then
    v_name := 'Jogador';
  end if;

  if v_given is null and public.display_name_taken(v_name) then
    v_name := left(v_name, 33) || ' ' || left(new.id::text, 6);
  elsif exists (select 1 from public.profiles p where private.name_key(p.nickname) = private.name_key(v_name)) then
    raise exception 'Nome ou apelido já existe' using errcode = '23505';
  end if;

  insert into public.profiles (id, display_name) values (new.id, v_name);
  return new;
end;
$$;

create or replace function public.display_name_taken(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where private.name_key(p.display_name) = private.name_key(p_name)
       or private.name_key(p.nickname) = private.name_key(p_name)
  );
$$;

-- Regras por dia de fut -------------------------------------------------------------
-- group_rules é o modelo da pelada; cada dia recebe uma cópia, ajustável até a
-- primeira partida começar.
alter table public.peladas
  add column duration_min     smallint check (duration_min between 1 and 60),
  add column goal_limit       smallint check (goal_limit between 1 and 20),
  add column first_goal_limit smallint check (first_goal_limit between 1 and 20),
  add column tie_rule         text check (tie_rule in ('choose', 'both_out'));

update public.peladas p set
  duration_min     = coalesce((select r.duration_min     from public.group_rules r where r.group_id = p.group_id), 10),
  goal_limit       = coalesce((select r.goal_limit       from public.group_rules r where r.group_id = p.group_id), 2),
  first_goal_limit = coalesce((select r.first_goal_limit from public.group_rules r where r.group_id = p.group_id), 3),
  tie_rule         = coalesce((select r.tie_rule         from public.group_rules r where r.group_id = p.group_id), 'choose');

alter table public.peladas
  alter column duration_min set not null,
  alter column goal_limit set not null,
  alter column first_goal_limit set not null,
  alter column tie_rule set not null,
  -- 0 e '' querem dizer "não informado": o trigger troca pelo modelo da pelada
  -- (os checks só são avaliados depois dele)
  alter column duration_min set default 0,
  alter column goal_limit set default 0,
  alter column first_goal_limit set default 0,
  alter column tie_rule set default '';
grant update (duration_min, goal_limit, first_goal_limit, tie_rule) on public.peladas to authenticated;

create function private.pelada_rules()
returns trigger language plpgsql set search_path = '' as $$
declare
  r public.group_rules;
begin
  if tg_op = 'INSERT' then
    select * into r from public.group_rules where group_id = new.group_id;
    new.duration_min := coalesce(nullif(new.duration_min, 0), r.duration_min, 10);
    new.goal_limit := coalesce(nullif(new.goal_limit, 0), r.goal_limit, 2);
    new.first_goal_limit := coalesce(nullif(new.first_goal_limit, 0), r.first_goal_limit, 3);
    new.tie_rule := coalesce(nullif(new.tie_rule, ''), r.tie_rule, 'choose');
  elsif (new.duration_min, new.goal_limit, new.first_goal_limit, new.tie_rule)
          is distinct from (old.duration_min, old.goal_limit, old.first_goal_limit, old.tie_rule)
        and exists (select 1 from public.games g where g.pelada_id = new.id) then
    raise exception 'As regras do dia não mudam depois que o jogo começa' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.pelada_rules() from public, anon, authenticated;
create trigger peladas_rules before insert or update on public.peladas
  for each row execute function private.pelada_rules();

create or replace function public.start_game(p_pelada_id uuid, p_team_a smallint, p_team_b smallint)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_pelada public.peladas;
  v_game uuid;
  v_number smallint;
  v_previous uuid;
  v_gk_a uuid;
  v_gk_b uuid;
begin
  -- trava o dia: dois admins não criam duas partidas ao mesmo tempo
  select * into v_pelada from public.peladas where id = p_pelada_id for update;
  if not found or v_pelada.status <> 'open' then
    raise exception 'Dia de fut indisponível' using errcode = '23514';
  end if;

  select coalesce(max(number), 0) + 1 into v_number from public.games where pelada_id = p_pelada_id;
  select id into v_previous from public.games where pelada_id = p_pelada_id order by number desc limit 1;

  insert into public.games (pelada_id, number, team_a, team_b, duration_s, goal_limit, running_since)
  values (p_pelada_id, v_number, p_team_a, p_team_b, v_pelada.duration_min * 60,
    case when v_number = 1 then v_pelada.first_goal_limit else v_pelada.goal_limit end, now())
  returning id into v_game;

  insert into public.game_players (game_id, athlete_id, team_no)
  select v_game, athlete_id, team_no from public.pelada_players
  where pelada_id = p_pelada_id and team_no in (p_team_a, p_team_b);

  -- goleiros: repete os da partida anterior (por lado); senão, os primeiros da lista
  select gp.athlete_id into v_gk_a from public.game_players gp join public.games g on g.id = gp.game_id
  where gp.game_id = v_previous and gp.is_goalkeeper and not gp.is_out and gp.team_no = g.team_a limit 1;
  select gp.athlete_id into v_gk_b from public.game_players gp join public.games g on g.id = gp.game_id
  where gp.game_id = v_previous and gp.is_goalkeeper and not gp.is_out and gp.team_no = g.team_b limit 1;

  if v_gk_a is null then
    select athlete_id into v_gk_a from public.pelada_players
    where pelada_id = p_pelada_id and is_goalkeeper and athlete_id is distinct from v_gk_b
    order by added_at, athlete_id limit 1;
  end if;
  if v_gk_b is null then
    select athlete_id into v_gk_b from public.pelada_players
    where pelada_id = p_pelada_id and is_goalkeeper and athlete_id is distinct from v_gk_a
    order by added_at, athlete_id limit 1;
  end if;
  if v_gk_a is not null then
    insert into public.game_players (game_id, athlete_id, team_no, is_goalkeeper)
    values (v_game, v_gk_a, p_team_a, true) on conflict do nothing;
  end if;
  if v_gk_b is not null then
    insert into public.game_players (game_id, athlete_id, team_no, is_goalkeeper)
    values (v_game, v_gk_b, p_team_b, true) on conflict do nothing;
  end if;

  return v_game;
end;
$$;

-- Frequência: dias em que jogou ÷ dias de fut com partida, contando só a partir
-- da entrada na pelada (ou do primeiro jogo, se for anterior).
create function public.athlete_days(p_group_id uuid, p_from date default null, p_to date default null, p_pelada_id uuid default null)
returns table (athlete_id uuid, days int, eligible_days int)
language sql stable set search_path = '' as $$
  with played as (
    select distinct gp.athlete_id, p.id as pelada_id, p.day
    from public.game_players gp
    join public.games g on g.id = gp.game_id and g.ended_at is not null
    join public.peladas p on p.id = g.pelada_id
    where p.group_id = p_group_id
  ),
  dias as (
    select p.id, p.day from public.peladas p
    where p.group_id = p_group_id
      and (p_from is null or p.day >= p_from) and (p_to is null or p.day <= p_to)
      and (p_pelada_id is null or p.id = p_pelada_id)
      and exists (select 1 from public.games g where g.pelada_id = p.id and g.ended_at is not null)
  ),
  inicio as (
    select a.id as athlete_id,
           least(
             (gm.joined_at at time zone 'America/Sao_Paulo')::date,
             (select min(x.day) from played x where x.athlete_id = a.id)
           ) as day   -- least ignora nulos
    from public.athletes a
    left join public.group_members gm on gm.group_id = a.group_id and gm.user_id = a.user_id
    where a.group_id = p_group_id
  )
  select i.athlete_id,
    (select count(*)::int from played x join dias d on d.id = x.pelada_id where x.athlete_id = i.athlete_id),
    (select count(*)::int from dias d where d.day >= i.day)
  from inicio i;
$$;
revoke all on function public.athlete_days(uuid, date, date, uuid) from public, anon;
grant execute on function public.athlete_days(uuid, date, date, uuid) to authenticated;

-- Situação atual: drepo e cezar são os únicos admins do sistema. Os outros
-- admins da pelada padrão voltam a ser jogadores. Sem essas contas (banco de
-- teste), nada muda.
insert into private.system_admins (user_id)
select p.id from public.profiles p where private.name_key(p.display_name) in ('drepo', 'cezar')
on conflict do nothing;

insert into public.group_members (group_id, user_id, role)
select g.id, s.user_id, 'admin' from public.groups g, private.system_admins s where g.is_default
on conflict (group_id, user_id) do update set role = 'admin';

update public.group_members gm set role = 'player'
from public.groups g
where g.id = gm.group_id and g.is_default and gm.role = 'admin'
  and exists (select 1 from private.system_admins)
  and not exists (select 1 from private.system_admins s where s.user_id = gm.user_id);
