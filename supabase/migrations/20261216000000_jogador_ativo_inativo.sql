-- =============================================================================
-- Jogador ativo e inativo. Fim do convidado.
--
-- Todo mundo é jogador (um perfil). Ativo = tem conta para entrar no app;
-- inativo = ainda sem conta. O perfil deixa de depender de auth.users: o
-- jogador inativo é só um perfil, e no primeiro acesso a conta é criada com o
-- MESMO id (o perfil, os vínculos com peladas e o histórico continuam valendo).
-- =============================================================================

-- Perfil sem conta -------------------------------------------------------------
alter table public.profiles drop constraint profiles_id_fkey;
alter table public.profiles alter column id set default gen_random_uuid();

-- Quando a conta foi ativada. Nulo = inativo. Ninguém escreve (os grants de
-- update de profiles são por coluna).
alter table public.profiles add column activated_at timestamptz;
update public.profiles set activated_at = created_at;

-- Apagar a conta continua apagando o perfil (antes era o ON DELETE CASCADE).
create function private.drop_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.profiles where id = old.id;
  return old;
end;
$$;
revoke all on function private.drop_profile() from public, anon, authenticated;
create trigger on_auth_user_deleted after delete on auth.users
  for each row execute function private.drop_profile();

-- Apelido = username: letras (com acento) e números, sem espaço nem símbolo --------
-- Contas antigas: tira o que não vale; se ficar curto ou repetido, ganha sufixo.
with limpo as (
  select p.id,
         left(regexp_replace(p.nickname, '[^0-9A-Za-zÀ-ÖØ-öø-ÿ]', '', 'g'), 34) as base,
         p.created_at
  from public.profiles p
  where p.nickname !~ '^[0-9A-Za-zÀ-ÖØ-öø-ÿ]{2,40}$'
),
numerado as (
  select l.id, l.base,
         row_number() over (partition by private.name_key(l.base) order by l.created_at, l.id) as n
  from limpo l
)
update public.profiles p
set nickname = case
  when n.n = 1 and char_length(n.base) >= 2
       and not exists (
         select 1 from public.profiles o
         where o.id <> p.id and private.name_key(o.nickname) = private.name_key(n.base)
       )
  then n.base
  else coalesce(nullif(n.base, ''), 'jogador') || left(replace(p.id::text, '-', ''), 6)
end
from numerado n
where n.id = p.id;

alter table public.profiles drop constraint profiles_nickname_valido;
alter table public.profiles add constraint profiles_nickname_valido
  check (nickname ~ '^[0-9A-Za-zÀ-ÖØ-öø-ÿ]{2,40}$');

-- Conta nova: o apelido nasce do nome, sem espaço nem símbolo.
create or replace function private.default_nickname()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_base text;
begin
  if new.nickname is null then
    v_base := left(regexp_replace(new.display_name, '[^0-9A-Za-zÀ-ÖØ-öø-ÿ]', '', 'g'), 34);
    if char_length(v_base) < 2 then
      v_base := 'jogador';
    end if;
    new.nickname := v_base;
    if exists (select 1 from public.profiles p where private.name_key(p.nickname) = private.name_key(new.nickname)) then
      new.nickname := v_base || left(replace(new.id::text, '-', ''), 6);
    end if;
  end if;
  return new;
end;
$$;

-- Cadastro: quem já tem perfil (jogador inativo) só passa a ativo -----------------
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_given text;
begin
  -- Ativação: a conta nasce com o id de um perfil que já existe. Só a secret key
  -- cria conta com id escolhido.
  if exists (select 1 from public.profiles p where p.id = new.id) then
    update public.profiles set activated_at = coalesce(activated_at, now()) where id = new.id;
    delete from private.player_invites where user_id = new.id;
    return new;
  end if;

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

  insert into public.profiles (id, display_name, activated_at) values (new.id, v_name, now());
  return new;
end;
$$;

-- Convites de primeiro acesso -------------------------------------------------------
-- Só o hash do token fica no banco. Um convite vivo por jogador.
create table private.player_invites (
  token_hash bytea primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create unique index player_invites_user_key on private.player_invites (user_id);
alter table private.player_invites enable row level security;
revoke all on private.player_invites from public, anon, authenticated;

-- Cria o jogador (inativo) já vinculado à pelada. Admin da pelada ou do sistema.
create function public.create_player(p_group_id uuid, p_name text, p_nickname text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_nick text := btrim(coalesce(p_nickname, ''));
  v_id uuid;
begin
  if not private.is_group_admin(p_group_id) then
    raise exception 'Só admin da pelada cria jogador' using errcode = '42501';
  end if;
  if char_length(v_name) not between 2 and 40 or position('@' in v_name) > 0 then
    raise exception 'Nome inválido' using errcode = '23514';
  end if;
  if v_nick !~ '^[0-9A-Za-zÀ-ÖØ-öø-ÿ]{2,40}$' then
    raise exception 'Apelido inválido' using errcode = '23514';
  end if;
  -- nome e apelido valem como login: não podem ser de outra pessoa
  if public.display_name_taken(v_name) then
    raise exception 'Esse nome já existe' using errcode = '23505', detail = 'name';
  end if;
  if public.display_name_taken(v_nick) and private.name_key(v_nick) <> private.name_key(v_name) then
    raise exception 'Esse apelido já existe' using errcode = '23505', detail = 'nickname';
  end if;

  insert into public.profiles (display_name, nickname) values (v_name, v_nick) returning id into v_id;
  -- o gatilho group_members_athlete cria o atleta da pelada
  insert into public.group_members (group_id, user_id, role) values (p_group_id, v_id, 'player');
  return v_id;
end;
$$;
revoke all on function public.create_player(uuid, text, text) from public, anon;
grant execute on function public.create_player(uuid, text, text) to authenticated;

-- Gera o link de primeiro acesso: devolve o token (só aparece agora).
create function public.create_player_invite(p_user_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not private.is_admin_of_user(p_user_id) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id and p.activated_at is null) then
    raise exception 'Esse jogador já está ativo' using errcode = '23514';
  end if;
  delete from private.player_invites where user_id = p_user_id;
  insert into private.player_invites (token_hash, user_id, created_by, expires_at)
  values (sha256(convert_to(v_token, 'UTF8')), p_user_id, (select auth.uid()), now() + interval '7 days');
  return v_token;
end;
$$;
revoke all on function public.create_player_invite(uuid) from public, anon;
grant execute on function public.create_player_invite(uuid) to authenticated;

-- Quem o link convida. Só o servidor do app (secret key) chama: a página é pública.
create function public.player_invite_info(p_token text)
returns table (user_id uuid, display_name text, nickname text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name, p.nickname
  from private.player_invites i
  join public.profiles p on p.id = i.user_id
  where i.token_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8'))
    and i.expires_at > now()
    and p.activated_at is null;
$$;
revoke all on function public.player_invite_info(text) from public, anon, authenticated;
grant execute on function public.player_invite_info(text) to service_role;

-- Sem convidado ---------------------------------------------------------------------
-- Convidados que já existam viram jogadores inativos da mesma pelada.
drop trigger athletes_guard_guest_name on public.athletes;
drop function private.guard_guest_name();
drop policy "atletas: admin cria convidado" on public.athletes;
drop policy "atletas: admin renomeia convidado" on public.athletes;
alter table public.athletes drop constraint athletes_check;

do $$
declare
  g record;
  v_id uuid;
  v_base text;
  v_nick text;
  v_name text;
begin
  for g in select a.id, a.group_id, a.name from public.athletes a where a.is_guest order by a.created_at, a.id loop
    v_base := left(regexp_replace(g.name, '[^0-9A-Za-zÀ-ÖØ-öø-ÿ]', '', 'g'), 34);
    if char_length(v_base) < 2 then
      v_base := 'jogador';
    end if;
    v_nick := v_base;
    if public.display_name_taken(v_nick) then
      v_nick := v_base || left(replace(g.id::text, '-', ''), 6);
    end if;
    v_name := btrim(g.name);
    if public.display_name_taken(v_name) then
      v_name := left(v_name, 33) || ' ' || left(g.id::text, 6);
    end if;
    insert into public.profiles (display_name, nickname) values (v_name, v_nick) returning id into v_id;
    update public.athletes set user_id = v_id, name = v_nick where id = g.id;
    insert into public.group_members (group_id, user_id, role) values (g.group_id, v_id, 'player')
    on conflict (group_id, user_id) do nothing;
  end loop;
end;
$$;

drop index public.athletes_guest_name_key;
alter table public.athletes drop column is_guest;
-- o atleta passa a ser sempre de um jogador; quem entra pelo gatilho do vínculo
revoke insert, update on public.athletes from authenticated;

-- A estatística não separa mais convidado.
drop function public.athlete_stats(uuid, date, date, uuid);
create function public.athlete_stats(p_group_id uuid, p_from date default null, p_to date default null, p_pelada_id uuid default null)
returns table (
  athlete_id uuid, name text, user_id uuid,
  days int, games int, field_games int, wins int, draws int, losses int,
  goals int, assists int, clean_sheets int, penalty_saves int
) language sql stable set search_path = '' as $$
  with g as (
    select gm.id, gm.pelada_id, gm.team_a, gm.team_b,
      (select count(*) from public.game_events e where e.game_id = gm.id and e.team_no = gm.team_a and e.kind <> 'penalty_save') as a,
      (select count(*) from public.game_events e where e.game_id = gm.id and e.team_no = gm.team_b and e.kind <> 'penalty_save') as b
    from public.games gm
    join public.peladas p on p.id = gm.pelada_id
    where p.group_id = p_group_id and gm.ended_at is not null
      and (p_from is null or p.day >= p_from) and (p_to is null or p.day <= p_to)
      and (p_pelada_id is null or p.id = p_pelada_id)
  ),
  played as (
    select gp.athlete_id, g.pelada_id, gp.is_goalkeeper,
      case when gp.team_no = g.team_a then g.a else g.b end as mine,
      case when gp.team_no = g.team_a then g.b else g.a end as theirs
    from g join public.game_players gp on gp.game_id = g.id
  ),
  ev as (
    select x.athlete_id, sum(x.goal)::int as goals, sum(x.assist)::int as assists, sum(x.save)::int as saves
    from (
      select e.athlete_id, (e.kind = 'goal')::int as goal, 0 as assist, (e.kind = 'penalty_save')::int as save
      from public.game_events e join g on g.id = e.game_id where e.athlete_id is not null
      union all
      select e.assist_id, 0, 1, 0 from public.game_events e join g on g.id = e.game_id where e.assist_id is not null
    ) x group by x.athlete_id
  )
  select a.id, a.name, a.user_id,
    count(distinct pl.pelada_id)::int,
    count(*)::int,
    count(*) filter (where not pl.is_goalkeeper)::int,
    count(*) filter (where not pl.is_goalkeeper and pl.mine > pl.theirs)::int,
    count(*) filter (where not pl.is_goalkeeper and pl.mine = pl.theirs)::int,
    count(*) filter (where not pl.is_goalkeeper and pl.mine < pl.theirs)::int,
    coalesce(max(ev.goals), 0), coalesce(max(ev.assists), 0),
    count(*) filter (where pl.is_goalkeeper and pl.theirs = 0)::int,
    coalesce(max(ev.saves), 0)
  from played pl
  join public.athletes a on a.id = pl.athlete_id
  left join ev on ev.athlete_id = pl.athlete_id
  group by a.id;
$$;
revoke all on function public.athlete_stats(uuid, date, date, uuid) from public, anon;
grant execute on function public.athlete_stats(uuid, date, date, uuid) to authenticated;
