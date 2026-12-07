-- =============================================================================
-- Fut de Quarta — schema inicial: perfis, grupos, papéis (admin/jogador),
-- partidas e estatísticas. Toda autorização é feita aqui via RLS.
--
-- Modelo de papéis:
--   * O papel é POR GRUPO (group_members.role). Hoje existe um único grupo
--     padrão, mas o modelo já suporta vários grupos no futuro.
--   * 'admin' é superconjunto de 'player': o admin também joga.
--   * Ninguém altera o próprio papel; só um admin do grupo promove/rebaixa,
--     e o grupo nunca fica sem admin.
-- =============================================================================

-- Funções auxiliares ficam num schema NÃO exposto pela API (PostgREST).
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.group_role as enum ('admin', 'player');
create type public.match_status as enum ('open', 'closed');

-- -----------------------------------------------------------------------------
-- Tabelas
-- -----------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null
               check (char_length(btrim(display_name)) between 2 and 40),
  avatar_url   text check (avatar_url is null or avatar_url ~ '^https://'),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.profiles is 'Dados públicos (dentro do grupo) de cada usuário.';

create table public.groups (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 2 and 60),
  slug       text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
-- No máximo um grupo padrão (onde novos cadastros entram automaticamente).
create unique index groups_single_default on public.groups (is_default) where is_default;

create table public.group_members (
  group_id  uuid not null references public.groups (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      public.group_role not null default 'player',
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members (user_id);

create table public.matches (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  played_at  timestamptz not null,
  location   text check (location is null or char_length(location) <= 120),
  notes      text check (notes is null or char_length(notes) <= 500),
  status     public.match_status not null default 'open',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index matches_group_played_idx on public.matches (group_id, played_at desc);

-- Quem jogou em cada partida.
create table public.match_players (
  match_id uuid not null references public.matches (id) on delete cascade,
  user_id  uuid not null references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (match_id, user_id)
);
create index match_players_user_idx on public.match_players (user_id);

-- Estatísticas: a FK composta garante que só existe estatística de quem jogou.
create table public.player_stats (
  match_id   uuid not null,
  user_id    uuid not null,
  goals      smallint not null default 0 check (goals between 0 and 50),
  assists    smallint not null default 0 check (assists between 0 and 50),
  updated_at timestamptz not null default now(),
  primary key (match_id, user_id),
  foreign key (match_id, user_id)
    references public.match_players (match_id, user_id) on delete cascade
);
create index player_stats_user_idx on public.player_stats (user_id);

-- -----------------------------------------------------------------------------
-- Funções auxiliares de autorização (SECURITY DEFINER evita recursão de RLS).
-- search_path vazio + nomes qualificados evitam sequestro de search_path.
-- -----------------------------------------------------------------------------
create function private.is_group_member(p_group_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = (select auth.uid())
  );
$$;

create function private.is_group_admin(p_group_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = (select auth.uid())
      and gm.role = 'admin'
  );
$$;

create function private.match_group_id(p_match_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select m.group_id from public.matches m where m.id = p_match_id;
$$;

create function private.match_is_open(p_match_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select m.status = 'open' from public.matches m where m.id = p_match_id), false);
$$;

-- Dois usuários se "enxergam" se compartilham pelo menos um grupo.
create function private.shares_group_with(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.group_members a
    join public.group_members b on b.group_id = a.group_id
    where a.user_id = (select auth.uid()) and b.user_id = p_user_id
  );
$$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Triggers
-- -----------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger matches_updated_at before update on public.matches
  for each row execute function private.set_updated_at();
create trigger player_stats_updated_at before update on public.player_stats
  for each row execute function private.set_updated_at();

-- Novo usuário no Auth => cria perfil e entra no grupo padrão como jogador.
create function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_default_group uuid;
begin
  v_name := left(btrim(coalesce(
    new.raw_user_meta_data ->> 'display_name',
    new.raw_user_meta_data ->> 'full_name',   -- Google (futuro)
    new.raw_user_meta_data ->> 'name',
    split_part(new.email, '@', 1)
  )), 40);
  if char_length(v_name) < 2 then
    v_name := 'Jogador';
  end if;

  insert into public.profiles (id, display_name) values (new.id, v_name);

  select g.id into v_default_group from public.groups g where g.is_default limit 1;
  if v_default_group is not null then
    insert into public.group_members (group_id, user_id, role)
    values (v_default_group, new.id, 'player');
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Partida: created_by é sempre quem criou (não pode ser forjado pelo cliente)
-- e group_id não pode ser trocado depois.
create function private.guard_match()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := (select auth.uid());
  else
    new.created_by := old.created_by;
    new.group_id := old.group_id;
  end if;
  return new;
end;
$$;

create trigger matches_guard before insert or update on public.matches
  for each row execute function private.guard_match();

-- Só membros do grupo da partida podem ser escalados nela.
create function private.guard_match_player()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Quem não é admin do grupo será barrado pelo RLS; não vaza outra mensagem antes.
  if (select auth.uid()) is not null
     and not private.is_group_admin(private.match_group_id(new.match_id)) then
    return new;
  end if;
  if not exists (
    select 1 from public.group_members gm
    where gm.user_id = new.user_id
      and gm.group_id = (select m.group_id from public.matches m where m.id = new.match_id)
  ) then
    raise exception 'Jogador não pertence ao grupo desta partida' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger match_players_guard before insert or update on public.match_players
  for each row execute function private.guard_match_player();

-- O grupo nunca pode ficar sem admin (exceto quando o próprio grupo é apagado).
create function private.guard_last_admin()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin'
     and (tg_op = 'DELETE' or new.role <> 'admin')
     and exists (select 1 from public.groups g where g.id = old.group_id)
     and not exists (
       select 1 from public.group_members gm
       where gm.group_id = old.group_id and gm.role = 'admin' and gm.user_id <> old.user_id
     )
  then
    raise exception 'O grupo precisa ter pelo menos um admin' using errcode = '23514';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger group_members_last_admin before update or delete on public.group_members
  for each row execute function private.guard_last_admin();

revoke all on all functions in schema private from public, anon;
grant execute on function
  private.is_group_member(uuid),
  private.is_group_admin(uuid),
  private.match_group_id(uuid),
  private.match_is_open(uuid),
  private.shares_group_with(uuid)
to authenticated;
-- Funções de trigger não precisam ser executáveis por ninguém da API.
revoke execute on function
  private.handle_new_user(),
  private.guard_match(),
  private.guard_match_player(),
  private.guard_last_admin(),
  private.set_updated_at()
from authenticated;

-- -----------------------------------------------------------------------------
-- Privilégios de tabela: anon não acessa nada; authenticated só o necessário.
-- (Defesa em profundidade: mesmo com GRANT, o RLS abaixo ainda filtra linhas.)
-- -----------------------------------------------------------------------------
revoke all on public.profiles, public.groups, public.group_members,
              public.matches, public.match_players, public.player_stats
  from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

grant select on public.groups to authenticated;
grant update (name) on public.groups to authenticated;

grant select, delete on public.group_members to authenticated;
grant update (role) on public.group_members to authenticated;

grant select, delete on public.matches to authenticated;
grant insert (group_id, played_at, location, notes, status) on public.matches to authenticated;
grant update (played_at, location, notes, status) on public.matches to authenticated;

grant select, delete on public.match_players to authenticated;
grant insert (match_id, user_id) on public.match_players to authenticated;

grant select, delete on public.player_stats to authenticated;
grant insert (match_id, user_id, goals, assists) on public.player_stats to authenticated;
grant update (goals, assists) on public.player_stats to authenticated;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.profiles      enable row level security;
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;
alter table public.matches       enable row level security;
alter table public.match_players enable row level security;
alter table public.player_stats  enable row level security;

-- profiles ---------------------------------------------------------------
create policy "profiles: ver o próprio e colegas de grupo"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_group_with(id));

create policy "profiles: editar só o próprio"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- groups ------------------------------------------------------------------
create policy "groups: membros veem"
  on public.groups for select to authenticated
  using (private.is_group_member(id));

create policy "groups: admin edita"
  on public.groups for update to authenticated
  using (private.is_group_admin(id))
  with check (private.is_group_admin(id));

-- group_members -------------------------------------------------------------
create policy "group_members: membros veem o elenco"
  on public.group_members for select to authenticated
  using (private.is_group_member(group_id));

create policy "group_members: admin altera papéis"
  on public.group_members for update to authenticated
  using (private.is_group_admin(group_id))
  with check (private.is_group_admin(group_id));

create policy "group_members: admin remove membros"
  on public.group_members for delete to authenticated
  using (private.is_group_admin(group_id));

-- matches -----------------------------------------------------------------
create policy "matches: membros veem"
  on public.matches for select to authenticated
  using (private.is_group_member(group_id));

create policy "matches: admin cria"
  on public.matches for insert to authenticated
  with check (private.is_group_admin(group_id));

create policy "matches: admin edita"
  on public.matches for update to authenticated
  using (private.is_group_admin(group_id))
  with check (private.is_group_admin(group_id));

create policy "matches: admin apaga"
  on public.matches for delete to authenticated
  using (private.is_group_admin(group_id));

-- match_players -------------------------------------------------------------
create policy "match_players: membros veem"
  on public.match_players for select to authenticated
  using (private.is_group_member(private.match_group_id(match_id)));

create policy "match_players: admin escala"
  on public.match_players for insert to authenticated
  with check (private.is_group_admin(private.match_group_id(match_id)));

create policy "match_players: admin remove"
  on public.match_players for delete to authenticated
  using (private.is_group_admin(private.match_group_id(match_id)));

-- player_stats --------------------------------------------------------------
create policy "player_stats: membros veem"
  on public.player_stats for select to authenticated
  using (private.is_group_member(private.match_group_id(match_id)));

-- Jogador lança a PRÓPRIA estatística enquanto a partida está aberta;
-- admin lança de qualquer jogador, a qualquer momento.
create policy "player_stats: jogador (aberta) ou admin insere"
  on public.player_stats for insert to authenticated
  with check (
    (user_id = (select auth.uid()) and private.match_is_open(match_id))
    or private.is_group_admin(private.match_group_id(match_id))
  );

create policy "player_stats: jogador (aberta) ou admin edita"
  on public.player_stats for update to authenticated
  using (
    (user_id = (select auth.uid()) and private.match_is_open(match_id))
    or private.is_group_admin(private.match_group_id(match_id))
  )
  with check (
    (user_id = (select auth.uid()) and private.match_is_open(match_id))
    or private.is_group_admin(private.match_group_id(match_id))
  );

create policy "player_stats: jogador (aberta) ou admin apaga"
  on public.player_stats for delete to authenticated
  using (
    (user_id = (select auth.uid()) and private.match_is_open(match_id))
    or private.is_group_admin(private.match_group_id(match_id))
  );

-- -----------------------------------------------------------------------------
-- Bootstrap do primeiro admin. NÃO é exposta à API: só roda pelo SQL Editor
-- do painel (role postgres). Uso:  select private.bootstrap_admin('voce@email.com');
-- -----------------------------------------------------------------------------
create function private.bootstrap_admin(p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_group uuid;
begin
  select u.id into v_user from auth.users u where lower(u.email) = lower(btrim(p_email));
  if v_user is null then
    raise exception 'Usuário % não encontrado. Crie a conta pelo site primeiro.', p_email;
  end if;
  select g.id into v_group from public.groups g where g.is_default limit 1;
  insert into public.group_members (group_id, user_id, role)
  values (v_group, v_user, 'admin')
  on conflict (group_id, user_id) do update set role = 'admin';
end;
$$;
revoke all on function private.bootstrap_admin(text) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Dados iniciais: o grupo padrão.
-- -----------------------------------------------------------------------------
insert into public.groups (name, slug, is_default)
values ('Fut de Quarta', 'fut-quarta', true);
