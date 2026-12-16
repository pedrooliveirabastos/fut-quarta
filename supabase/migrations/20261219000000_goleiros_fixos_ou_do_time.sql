-- Goleiros: fixos nos lados (padrão) ou acompanhando o time.
--  fixed: dois gols (1 e 2). Cada goleiro fica num gol e os times rodam na frente dele.
--         Gol 1 é o lado do primeiro time do confronto, gol 2 o do segundo.
--  team:  o goleiro é alocado em um time e entra em quadra com ele.

alter table public.group_rules
  add column goalkeeper_mode text not null default 'fixed' check (goalkeeper_mode in ('fixed', 'team'));
alter table public.peladas
  add column goalkeeper_mode text not null default 'fixed' check (goalkeeper_mode in ('fixed', 'team'));
-- '' quer dizer "não informado": o trigger troca pelo modelo da pelada
alter table public.peladas alter column goalkeeper_mode set default '';
grant update (goalkeeper_mode) on public.peladas to authenticated;

-- Goleiro pode ter time (modo team) e, no modo fixo, ocupa um dos dois gols.
alter table public.pelada_players drop constraint pelada_players_check;
alter table public.pelada_players
  add column gk_slot smallint check (gk_slot in (1, 2)),
  add constraint pelada_players_gk_slot_goleiro_check check (gk_slot is null or is_goalkeeper);
create unique index pelada_players_gk_slot_key on public.pelada_players (pelada_id, gk_slot)
  where gk_slot is not null;

create or replace function private.pelada_rules()
returns trigger language plpgsql set search_path = '' as $$
declare
  r public.group_rules;
begin
  if tg_op = 'INSERT' then
    select * into r from public.group_rules where group_id = new.group_id;
    new.duration_min := coalesce(nullif(new.duration_min, 0), r.duration_min, 10);
    new.first_duration_min := coalesce(new.first_duration_min, r.first_duration_min);
    new.goal_limit := coalesce(nullif(new.goal_limit, 0), r.goal_limit, 2);
    new.first_goal_limit := coalesce(nullif(new.first_goal_limit, 0), r.first_goal_limit, 3);
    new.tie_rule := coalesce(nullif(new.tie_rule, ''), r.tie_rule, 'choose');
    new.goalkeeper_mode := coalesce(nullif(new.goalkeeper_mode, ''), r.goalkeeper_mode, 'fixed');
  elsif (new.duration_min, new.first_duration_min, new.goal_limit, new.first_goal_limit, new.tie_rule, new.goalkeeper_mode)
          is distinct from
        (old.duration_min, old.first_duration_min, old.goal_limit, old.first_goal_limit, old.tie_rule, old.goalkeeper_mode)
        and exists (select 1 from public.games g where g.pelada_id = new.id) then
    raise exception 'As regras do dia não mudam depois que o jogo começa' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Preenche gol vazio com o primeiro goleiro (por ordem de chegada) que está sem gol.
-- Vale para o que a tela mostra e para o que a partida usa: é a mesma conta.
create function public.fill_goalkeeper_slots(p_pelada_id uuid)
returns void language plpgsql set search_path = '' as $$
declare
  v_slot smallint;
  v_athlete uuid;
begin
  update public.pelada_players set gk_slot = null
  where pelada_id = p_pelada_id and gk_slot is not null and not is_goalkeeper;

  foreach v_slot in array array[1, 2]::smallint[] loop
    if not exists (select 1 from public.pelada_players where pelada_id = p_pelada_id and gk_slot = v_slot) then
      select athlete_id into v_athlete from public.pelada_players
      where pelada_id = p_pelada_id and is_goalkeeper and gk_slot is null
      order by added_at, athlete_id limit 1;
      if v_athlete is not null then
        update public.pelada_players set gk_slot = v_slot where pelada_id = p_pelada_id and athlete_id = v_athlete;
      end if;
    end if;
  end loop;
end;
$$;

-- Põe um goleiro em um gol. Quem estava lá troca de lugar com ele: vai para o gol que ele
-- deixou ou, se ele vinha da reserva, vai para a reserva. Um goleiro nunca ocupa dois gols.
create function public.set_goalkeeper_slot(p_pelada_id uuid, p_athlete_id uuid, p_slot smallint)
returns void language plpgsql set search_path = '' as $$
declare
  v_old smallint;
  v_other uuid;
begin
  if p_slot not in (1, 2) then
    raise exception 'Gol inválido' using errcode = '23514';
  end if;
  if exists (select 1 from public.games where pelada_id = p_pelada_id and ended_at is null) then
    raise exception 'Há uma partida em andamento' using errcode = '23514';
  end if;

  perform public.fill_goalkeeper_slots(p_pelada_id);
  select gk_slot into v_old from public.pelada_players
  where pelada_id = p_pelada_id and athlete_id = p_athlete_id and is_goalkeeper for update;
  if not found then
    raise exception 'Jogador não é goleiro' using errcode = '23514';
  end if;
  if v_old = p_slot then
    return;
  end if;

  select athlete_id into v_other from public.pelada_players where pelada_id = p_pelada_id and gk_slot = p_slot;
  update public.pelada_players set gk_slot = null
  where pelada_id = p_pelada_id and athlete_id in (p_athlete_id, v_other);
  update public.pelada_players set gk_slot = p_slot where pelada_id = p_pelada_id and athlete_id = p_athlete_id;
  if v_other is not null and v_old is not null then
    update public.pelada_players set gk_slot = v_old where pelada_id = p_pelada_id and athlete_id = v_other;
  end if;
end;
$$;

revoke all on function public.fill_goalkeeper_slots(uuid), public.set_goalkeeper_slot(uuid, uuid, smallint) from public, anon;
grant execute on function public.fill_goalkeeper_slots(uuid), public.set_goalkeeper_slot(uuid, uuid, smallint) to authenticated;

create or replace function public.start_game(p_pelada_id uuid, p_team_a smallint, p_team_b smallint)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_pelada public.peladas;
  v_game uuid;
  v_number smallint;
  v_gk_a uuid;
  v_gk_b uuid;
begin
  -- trava o dia: dois admins não criam duas partidas ao mesmo tempo
  select * into v_pelada from public.peladas where id = p_pelada_id for update;
  if not found or v_pelada.status <> 'open' then
    raise exception 'Dia de fut indisponível' using errcode = '23514';
  end if;

  select coalesce(max(number), 0) + 1 into v_number from public.games where pelada_id = p_pelada_id;

  insert into public.games (pelada_id, number, team_a, team_b, duration_s, goal_limit, running_since)
  values (p_pelada_id, v_number, p_team_a, p_team_b,
    case when v_number = 1 then coalesce(v_pelada.first_duration_min, v_pelada.duration_min)
         else v_pelada.duration_min end * 60,
    case when v_number = 1 then v_pelada.first_goal_limit else v_pelada.goal_limit end, now())
  returning id into v_game;

  -- no modo "team" o goleiro entra com o time; no fixo, só pelos gols
  insert into public.game_players (game_id, athlete_id, team_no, is_goalkeeper)
  select v_game, athlete_id, team_no, is_goalkeeper from public.pelada_players
  where pelada_id = p_pelada_id and team_no in (p_team_a, p_team_b)
    and (not is_goalkeeper or v_pelada.goalkeeper_mode = 'team');

  if v_pelada.goalkeeper_mode = 'fixed' then
    perform public.fill_goalkeeper_slots(p_pelada_id);
    select athlete_id into v_gk_a from public.pelada_players where pelada_id = p_pelada_id and gk_slot = 1;
    select athlete_id into v_gk_b from public.pelada_players where pelada_id = p_pelada_id and gk_slot = 2;
    if v_gk_a is not null then
      insert into public.game_players (game_id, athlete_id, team_no, is_goalkeeper)
      values (v_game, v_gk_a, p_team_a, true) on conflict do nothing;
    end if;
    if v_gk_b is not null then
      insert into public.game_players (game_id, athlete_id, team_no, is_goalkeeper)
      values (v_game, v_gk_b, p_team_b, true) on conflict do nothing;
    end if;
  end if;

  return v_game;
end;
$$;

-- p_in entra no lugar de p_out, no mesmo lado. Serve também para trocar o goleiro.
-- No modo fixo, trocar o goleiro troca quem ocupa o gol daí em diante; e se p_in é o
-- goleiro do outro gol, os dois trocam de lado.
create or replace function public.substitute(p_game_id uuid, p_out uuid, p_in uuid)
returns void language plpgsql set search_path = '' as $$
declare
  v_out public.game_players;
  v_in public.game_players;
  v_game public.games;
  v_mode text;
  v_slot smallint;
begin
  select * into v_out from public.game_players
  where game_id = p_game_id and athlete_id = p_out and not is_out for update;
  if not found or p_out = p_in then
    raise exception 'Jogador não está em campo' using errcode = '23514';
  end if;

  select * into v_game from public.games where id = p_game_id;
  select goalkeeper_mode into v_mode from public.peladas where id = v_game.pelada_id;
  v_slot := case when v_out.team_no = v_game.team_a then 1 else 2 end;

  select * into v_in from public.game_players where game_id = p_game_id and athlete_id = p_in and not is_out;
  if found then
    if v_mode = 'fixed' and v_out.is_goalkeeper and v_in.is_goalkeeper and v_in.team_no <> v_out.team_no then
      update public.game_players
      set team_no = case when athlete_id = p_out then v_in.team_no else v_out.team_no end
      where game_id = p_game_id and athlete_id in (p_out, p_in);
      update public.pelada_players set gk_slot = null
      where pelada_id = v_game.pelada_id and athlete_id in (p_out, p_in);
      update public.pelada_players
      set gk_slot = case when athlete_id = p_in then v_slot else 3 - v_slot end
      where pelada_id = v_game.pelada_id and athlete_id in (p_out, p_in);
      return;
    end if;
    raise exception 'Jogador já está em campo' using errcode = '23514';
  end if;

  update public.game_players set is_out = true where game_id = p_game_id and athlete_id = p_out;
  insert into public.game_players (game_id, athlete_id, team_no, is_goalkeeper)
  values (p_game_id, p_in, v_out.team_no, v_out.is_goalkeeper)
  on conflict (game_id, athlete_id)
  do update set team_no = excluded.team_no, is_goalkeeper = excluded.is_goalkeeper, is_out = false;

  if v_mode = 'fixed' and v_out.is_goalkeeper then
    update public.pelada_players set gk_slot = null
    where pelada_id = v_game.pelada_id and athlete_id in (p_out, p_in);
    update public.pelada_players set gk_slot = v_slot
    where pelada_id = v_game.pelada_id and athlete_id = p_in and is_goalkeeper;
  end if;
end;
$$;
