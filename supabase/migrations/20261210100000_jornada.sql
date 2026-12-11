-- =============================================================================
-- Jornada completa: atletas (cadastrados e convidados), presença, times,
-- partidas ao vivo, votação, estatísticas, apelido, celular e regras do fut.
-- Só adiciona: as tabelas antigas continuam até a publicação.
-- =============================================================================

-- Apelido (aparece nas listas) --------------------------------------------------
alter table public.profiles add column nickname text;
update public.profiles set nickname = display_name;
alter table public.profiles
  alter column nickname set not null,
  add constraint profiles_nickname_valido
    check (char_length(btrim(nickname)) between 2 and 40 and position('@' in nickname) = 0);
create unique index profiles_nickname_key on public.profiles (private.name_key(nickname));
grant update (nickname) on public.profiles to authenticated;

-- Conta nova: apelido começa igual ao nome (com sufixo se já usado por alguém).
create function private.default_nickname()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.nickname is null then
    new.nickname := new.display_name;
    if exists (select 1 from public.profiles p where private.name_key(p.nickname) = private.name_key(new.nickname)) then
      new.nickname := left(new.display_name, 33) || ' ' || left(new.id::text, 6);
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.default_nickname() from public, anon, authenticated;
create trigger profiles_default_nickname before insert on public.profiles
  for each row execute function private.default_nickname();

-- Celular: o próprio dono e admins do grupo ------------------------------------
create table public.profile_phones (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  phone   text not null check (phone ~ '^[0-9 ()+-]{8,20}$')
);
revoke all on public.profile_phones from anon, authenticated;
grant select, delete on public.profile_phones to authenticated;
grant insert (user_id, phone) on public.profile_phones to authenticated;
-- user_id também: o "salvar ou atualizar" da API reescreve a chave (o RLS impede trocar de dono)
grant update (user_id, phone) on public.profile_phones to authenticated;

create function private.is_admin_of_user(p_user_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members a
    join public.group_members b on b.group_id = a.group_id
    where a.user_id = (select auth.uid()) and a.role = 'admin' and b.user_id = p_user_id
  );
$$;

alter table public.profile_phones enable row level security;
create policy "celular: dono ou admin vê" on public.profile_phones for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin_of_user(user_id));
create policy "celular: dono insere" on public.profile_phones for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "celular: dono edita" on public.profile_phones for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "celular: dono apaga" on public.profile_phones for delete to authenticated
  using (user_id = (select auth.uid()));

-- Atletas: um por membro do grupo, mais os convidados --------------------------
create table public.athletes (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid references public.profiles (id) on delete set null,
  -- cópia do apelido (ou nome do convidado): o histórico sobrevive à saída do membro
  name       text not null check (char_length(btrim(name)) between 2 and 40),
  is_guest   boolean not null default false,
  created_at timestamptz not null default now(),
  unique (group_id, user_id),
  check (not is_guest or user_id is null)
);
create unique index athletes_guest_name_key on public.athletes (group_id, private.name_key(name)) where is_guest;

create function private.athlete_for_member()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.athletes (group_id, user_id, name)
  select new.group_id, p.id, p.nickname from public.profiles p where p.id = new.user_id
  on conflict (group_id, user_id) do nothing;
  return new;
end;
$$;
create trigger group_members_athlete after insert on public.group_members
  for each row execute function private.athlete_for_member();

create function private.sync_athlete_name()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.athletes set name = new.nickname where user_id = new.id;
  return new;
end;
$$;
create trigger profiles_sync_athlete after update of nickname on public.profiles
  for each row execute function private.sync_athlete_name();
revoke all on function private.athlete_for_member(), private.sync_athlete_name() from public, anon, authenticated;

insert into public.athletes (group_id, user_id, name)
select gm.group_id, p.id, p.nickname
from public.group_members gm join public.profiles p on p.id = gm.user_id;

-- Regras do fut -----------------------------------------------------------------
create table public.group_rules (
  group_id         uuid primary key references public.groups (id) on delete cascade,
  duration_min     smallint not null default 10 check (duration_min between 1 and 60),
  goal_limit       smallint not null default 2 check (goal_limit between 1 and 20),
  first_goal_limit smallint not null default 3 check (first_goal_limit between 1 and 20),
  tie_rule         text not null default 'choose' check (tie_rule in ('choose', 'both_out'))
);

-- Pelada: times e votação --------------------------------------------------------
alter table public.peladas
  add column team_count smallint not null default 3 check (team_count between 2 and 6),
  add column voting_closes_at timestamptz;
grant update (team_count, voting_closes_at) on public.peladas to authenticated;

create table public.pelada_players (
  pelada_id     uuid not null references public.peladas (id) on delete cascade,
  athlete_id    uuid not null references public.athletes (id) on delete cascade,
  is_goalkeeper boolean not null default false,
  tier          smallint check (tier between 1 and 20),
  tier_order    smallint,
  team_no       smallint check (team_no between 1 and 6),
  added_at      timestamptz not null default now(),
  primary key (pelada_id, athlete_id),
  check (not is_goalkeeper or team_no is null)
);

-- Partidas ------------------------------------------------------------------------
create table public.games (
  id            uuid primary key default gen_random_uuid(),
  pelada_id     uuid not null references public.peladas (id) on delete cascade,
  number        smallint not null,
  team_a        smallint not null check (team_a between 1 and 6),
  team_b        smallint not null check (team_b between 1 and 6),
  duration_s    int not null,
  goal_limit    smallint not null,
  -- cronômetro: tempo acumulado + desde quando está rodando (null = parado)
  elapsed_ms    int not null default 0,
  running_since timestamptz,
  ended_at      timestamptz,
  -- time que fica para a próxima; 0 = os dois saem; null = empate ainda sem decisão
  stays         smallint check (stays between 0 and 6),
  created_at    timestamptz not null default now(),
  unique (pelada_id, number),
  check (team_a <> team_b)
);
create unique index games_one_live on public.games (pelada_id) where ended_at is null;

-- Quem jogou cada partida. Quem sai numa substituição continua com o jogo e o resultado.
create table public.game_players (
  game_id       uuid not null references public.games (id) on delete cascade,
  athlete_id    uuid not null references public.athletes (id) on delete cascade,
  team_no       smallint not null,
  is_goalkeeper boolean not null default false,
  is_out        boolean not null default false,
  primary key (game_id, athlete_id)
);
create index game_players_athlete_idx on public.game_players (athlete_id);

create table public.game_events (
  id         bigint generated always as identity primary key,
  game_id    uuid not null references public.games (id) on delete cascade,
  kind       text not null check (kind in ('goal', 'own_goal', 'penalty_save')),
  -- gol: time que marcou. pênalti defendido: time do goleiro.
  team_no    smallint not null,
  athlete_id uuid references public.athletes (id) on delete cascade,
  assist_id  uuid references public.athletes (id) on delete set null,
  at_ms      int not null default 0,
  created_at timestamptz not null default now(),
  check ((kind = 'own_goal') = (athlete_id is null)),
  check (assist_id is null or (kind = 'goal' and assist_id <> athlete_id))
);
create index game_events_game_idx on public.game_events (game_id);

-- Votos: secretos (cada um só lê o próprio) ---------------------------------------
create table public.votes (
  pelada_id  uuid not null references public.peladas (id) on delete cascade,
  voter_id   uuid not null references public.profiles (id) on delete cascade,
  category   text not null check (category in ('mvp', 'bagre')),
  athlete_id uuid not null references public.athletes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (pelada_id, voter_id, category)
);

-- Auxiliares de autorização ---------------------------------------------------------
create function private.pelada_group_id(p_pelada_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select group_id from public.peladas where id = p_pelada_id;
$$;
create function private.game_group_id(p_game_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select p.group_id from public.games g join public.peladas p on p.id = g.pelada_id where g.id = p_game_id;
$$;
-- Votação aberta, eu estava na pelada, o votado também, e não sou eu.
create function private.can_vote(p_pelada_id uuid, p_athlete_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.peladas p
    join public.pelada_players me on me.pelada_id = p.id
    join public.athletes mine on mine.id = me.athlete_id and mine.user_id = (select auth.uid())
    join public.pelada_players target on target.pelada_id = p.id and target.athlete_id = p_athlete_id
    where p.id = p_pelada_id
      and p.status = 'closed' and p.voting_closes_at > now()
      and target.athlete_id <> mine.id
      and private.is_group_member(p.group_id)
  );
$$;

-- Atletas de um registro precisam ser do mesmo grupo da pelada.
create function private.guard_same_group()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_group uuid;
begin
  if tg_table_name = 'pelada_players' then
    v_group := private.pelada_group_id(new.pelada_id);
  else
    v_group := private.game_group_id(new.game_id);
  end if;
  if not exists (select 1 from public.athletes a where a.id = new.athlete_id and a.group_id = v_group) then
    raise exception 'Atleta de outro grupo' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger pelada_players_same_group before insert or update of athlete_id on public.pelada_players
  for each row execute function private.guard_same_group();
create trigger game_players_same_group before insert or update of athlete_id on public.game_players
  for each row execute function private.guard_same_group();
revoke all on function private.guard_same_group() from public, anon, authenticated;

revoke all on function private.pelada_group_id(uuid), private.game_group_id(uuid),
  private.can_vote(uuid, uuid), private.is_admin_of_user(uuid) from public, anon;
grant execute on function private.pelada_group_id(uuid), private.game_group_id(uuid),
  private.can_vote(uuid, uuid), private.is_admin_of_user(uuid) to authenticated;

-- Privilégios e RLS: membros veem, admins escrevem ---------------------------------
revoke all on public.athletes, public.group_rules, public.pelada_players, public.games,
  public.game_players, public.game_events, public.votes from anon, authenticated;

grant select, insert, update, delete on public.pelada_players, public.games,
  public.game_players, public.game_events, public.group_rules to authenticated;
grant select on public.athletes to authenticated;
grant insert (group_id, name, is_guest) on public.athletes to authenticated;
grant update (name) on public.athletes to authenticated;
grant select, delete on public.votes to authenticated;
grant insert (pelada_id, voter_id, category, athlete_id) on public.votes to authenticated;

alter table public.athletes       enable row level security;
alter table public.group_rules    enable row level security;
alter table public.pelada_players enable row level security;
alter table public.games          enable row level security;
alter table public.game_players   enable row level security;
alter table public.game_events    enable row level security;
alter table public.votes          enable row level security;

create policy "atletas: membros veem" on public.athletes for select to authenticated
  using (private.is_group_member(group_id));
create policy "atletas: admin cria convidado" on public.athletes for insert to authenticated
  with check (is_guest and private.is_group_admin(group_id));
create policy "atletas: admin renomeia convidado" on public.athletes for update to authenticated
  using (is_guest and private.is_group_admin(group_id))
  with check (is_guest and private.is_group_admin(group_id));

create policy "regras: membros veem" on public.group_rules for select to authenticated
  using (private.is_group_member(group_id));
create policy "regras: admin altera" on public.group_rules for all to authenticated
  using (private.is_group_admin(group_id)) with check (private.is_group_admin(group_id));

create policy "presença: membros veem" on public.pelada_players for select to authenticated
  using (private.is_group_member(private.pelada_group_id(pelada_id)));
create policy "presença: admin altera" on public.pelada_players for all to authenticated
  using (private.is_group_admin(private.pelada_group_id(pelada_id)))
  with check (private.is_group_admin(private.pelada_group_id(pelada_id)));

create policy "partidas: membros veem" on public.games for select to authenticated
  using (private.is_group_member(private.pelada_group_id(pelada_id)));
create policy "partidas: admin altera" on public.games for all to authenticated
  using (private.is_group_admin(private.pelada_group_id(pelada_id)))
  with check (private.is_group_admin(private.pelada_group_id(pelada_id)));

create policy "jogadores da partida: membros veem" on public.game_players for select to authenticated
  using (private.is_group_member(private.game_group_id(game_id)));
create policy "jogadores da partida: admin altera" on public.game_players for all to authenticated
  using (private.is_group_admin(private.game_group_id(game_id)))
  with check (private.is_group_admin(private.game_group_id(game_id)));

create policy "lances: membros veem" on public.game_events for select to authenticated
  using (private.is_group_member(private.game_group_id(game_id)));
create policy "lances: admin altera" on public.game_events for all to authenticated
  using (private.is_group_admin(private.game_group_id(game_id)))
  with check (private.is_group_admin(private.game_group_id(game_id)));

create policy "votos: cada um vê o seu" on public.votes for select to authenticated
  using (voter_id = (select auth.uid()));
create policy "votos: quem jogou vota" on public.votes for insert to authenticated
  with check (voter_id = (select auth.uid()) and private.can_vote(pelada_id, athlete_id));
create policy "votos: trocar enquanto aberta" on public.votes for delete to authenticated
  using (voter_id = (select auth.uid()) and private.can_vote(pelada_id, athlete_id));

-- Operações atômicas (security invoker: o RLS acima vale) -----------------------------
create function public.start_game(p_pelada_id uuid, p_team_a smallint, p_team_b smallint)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_pelada public.peladas;
  v_rules public.group_rules;
  v_game uuid;
  v_number smallint;
  v_previous uuid;
  v_gk_a uuid;
  v_gk_b uuid;
begin
  -- trava a pelada: dois admins não criam duas partidas ao mesmo tempo
  select * into v_pelada from public.peladas where id = p_pelada_id for update;
  if not found or v_pelada.status <> 'open' then
    raise exception 'Pelada indisponível' using errcode = '23514';
  end if;
  select * into v_rules from public.group_rules where group_id = v_pelada.group_id;

  select coalesce(max(number), 0) + 1 into v_number from public.games where pelada_id = p_pelada_id;
  select id into v_previous from public.games where pelada_id = p_pelada_id order by number desc limit 1;

  insert into public.games (pelada_id, number, team_a, team_b, duration_s, goal_limit, running_since)
  values (p_pelada_id, v_number, p_team_a, p_team_b,
    coalesce(v_rules.duration_min, 10) * 60,
    case when v_number = 1 then coalesce(v_rules.first_goal_limit, 3) else coalesce(v_rules.goal_limit, 2) end,
    now())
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

create function public.toggle_timer(p_game_id uuid)
returns void language sql set search_path = '' as $$
  update public.games set
    elapsed_ms = case when running_since is null then elapsed_ms
                 else elapsed_ms + (extract(epoch from (now() - running_since)) * 1000)::int end,
    running_since = case when running_since is null then now() end
  where id = p_game_id and ended_at is null;
$$;

create function public.end_game(p_game_id uuid)
returns void language plpgsql set search_path = '' as $$
declare
  v_game public.games;
  v_a int;
  v_b int;
  v_teams smallint;
begin
  select * into v_game from public.games where id = p_game_id for update;
  if not found or v_game.ended_at is not null then
    return;
  end if;
  select count(*) filter (where team_no = v_game.team_a and kind <> 'penalty_save'),
         count(*) filter (where team_no = v_game.team_b and kind <> 'penalty_save')
    into v_a, v_b from public.game_events where game_id = p_game_id;
  select team_count into v_teams from public.peladas where id = v_game.pelada_id;

  update public.games set
    elapsed_ms = case when running_since is null then elapsed_ms
                 else elapsed_ms + (extract(epoch from (now() - running_since)) * 1000)::int end,
    running_since = null,
    ended_at = now(),
    -- com só 2 times não há o que decidir no empate
    stays = case when v_a > v_b then v_game.team_a
                 when v_b > v_a then v_game.team_b
                 when v_teams = 2 then v_game.team_a end
  where id = p_game_id;
end;
$$;

-- p_in entra no lugar de p_out, no mesmo lado. Serve também para trocar o goleiro.
create function public.substitute(p_game_id uuid, p_out uuid, p_in uuid)
returns void language plpgsql set search_path = '' as $$
declare
  v_out public.game_players;
begin
  select * into v_out from public.game_players
  where game_id = p_game_id and athlete_id = p_out and not is_out for update;
  if not found or p_out = p_in then
    raise exception 'Jogador não está em campo' using errcode = '23514';
  end if;
  if exists (select 1 from public.game_players where game_id = p_game_id and athlete_id = p_in and not is_out) then
    raise exception 'Jogador já está em campo' using errcode = '23514';
  end if;
  update public.game_players set is_out = true where game_id = p_game_id and athlete_id = p_out;
  insert into public.game_players (game_id, athlete_id, team_no, is_goalkeeper)
  values (p_game_id, p_in, v_out.team_no, v_out.is_goalkeeper)
  on conflict (game_id, athlete_id)
  do update set team_no = excluded.team_no, is_goalkeeper = excluded.is_goalkeeper, is_out = false;
end;
$$;

create function public.close_pelada(p_pelada_id uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.games where pelada_id = p_pelada_id and ended_at is null) then
    raise exception 'Há uma partida em andamento' using errcode = '23514';
  end if;
  update public.peladas set status = 'closed', voting_closes_at = now() + interval '24 hours'
  where id = p_pelada_id and status = 'open';
end;
$$;

-- Estatísticas (security invoker). Goleiro não ganha vitória/empate/derrota.
create function public.athlete_stats(p_group_id uuid, p_from date default null, p_to date default null, p_pelada_id uuid default null)
returns table (
  athlete_id uuid, name text, user_id uuid, is_guest boolean,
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
  select a.id, a.name, a.user_id, a.is_guest,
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

-- Prêmios: MVP e bagre (votação encerrada), artilheiro e garçom (pelada encerrada).
-- security definer porque os votos são secretos; só devolve os vencedores.
create function public.awards(p_group_id uuid, p_from date default null, p_to date default null, p_pelada_id uuid default null)
returns table (pelada_id uuid, athlete_id uuid, award text)
language sql stable security definer set search_path = '' as $$
  with p as (
    select id, voting_closes_at from public.peladas
    where group_id = p_group_id and status = 'closed' and private.is_group_member(p_group_id)
      and (p_from is null or day >= p_from) and (p_to is null or day <= p_to)
      and (p_pelada_id is null or id = p_pelada_id)
  ),
  counts as (
    select v.pelada_id, v.athlete_id, v.category as award, count(*) as n
    from public.votes v join p on p.id = v.pelada_id
    where p.voting_closes_at <= now()
    group by 1, 2, 3
    union all
    select g.pelada_id, e.athlete_id, 'artilheiro', count(*)
    from public.game_events e join public.games g on g.id = e.game_id join p on p.id = g.pelada_id
    where e.kind = 'goal' group by 1, 2
    union all
    select g.pelada_id, e.assist_id, 'garcom', count(*)
    from public.game_events e join public.games g on g.id = e.game_id join p on p.id = g.pelada_id
    where e.assist_id is not null group by 1, 2
  ),
  ranked as (
    select c.*, rank() over (partition by c.pelada_id, c.award order by c.n desc) as pos from counts c
  )
  select r.pelada_id, r.athlete_id, r.award from ranked r where r.pos = 1;
$$;

revoke all on function public.start_game(uuid, smallint, smallint), public.toggle_timer(uuid),
  public.end_game(uuid), public.substitute(uuid, uuid, uuid), public.close_pelada(uuid),
  public.athlete_stats(uuid, date, date, uuid), public.awards(uuid, date, date, uuid) from public, anon;
grant execute on function public.start_game(uuid, smallint, smallint), public.toggle_timer(uuid),
  public.end_game(uuid), public.substitute(uuid, uuid, uuid), public.close_pelada(uuid),
  public.athlete_stats(uuid, date, date, uuid), public.awards(uuid, date, date, uuid) to authenticated;

-- Corrigir gols de uma partida encerrada ajusta quem "ficou" (usado no rodízio).
create function private.sync_game_winner()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_game uuid := coalesce(new.game_id, old.game_id);
begin
  update public.games g set stays = case when s.a > s.b then g.team_a else g.team_b end
  from (
    select count(*) filter (where e.team_no = x.team_a and e.kind <> 'penalty_save') as a,
           count(*) filter (where e.team_no = x.team_b and e.kind <> 'penalty_save') as b
    from public.games x left join public.game_events e on e.game_id = x.id
    where x.id = v_game
  ) s
  where g.id = v_game and g.ended_at is not null and s.a <> s.b;
  return null;
end;
$$;
grant execute on function private.sync_game_winner() to authenticated;
create trigger game_events_winner after insert or delete on public.game_events
  for each row execute function private.sync_game_winner();
