-- =============================================================================
-- Partida nasce parada (o admin inicia), +1 min no tempo, troca de lados e
-- gravação dos tiers em uma chamada só.
-- =============================================================================

-- A partida só começa a contar quando o admin toca em "Iniciar partida".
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

  -- running_since vazio: o cronômetro fica parado até o admin iniciar
  insert into public.games (pelada_id, number, team_a, team_b, duration_s, goal_limit)
  values (p_pelada_id, v_number, p_team_a, p_team_b,
    case when v_number = 1 then coalesce(v_pelada.first_duration_min, v_pelada.duration_min)
         else v_pelada.duration_min end * 60,
    case when v_number = 1 then v_pelada.first_goal_limit else v_pelada.goal_limit end)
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

-- Acrescenta um minuto ao tempo da partida em andamento (quantas vezes precisar).
create function public.add_game_minute(p_game_id uuid)
returns void language sql set search_path = '' as $$
  update public.games set duration_s = duration_s + 60
  where id = p_game_id and ended_at is null;
$$;

-- Troca os lados do campo. Com goleiro fixo, o goleiro fica no gol e passa a defender
-- o outro time; isso mudaria o jogo inteiro dele, então só vale antes do primeiro lance.
create function public.swap_sides(p_game_id uuid)
returns void language plpgsql set search_path = '' as $$
declare
  v_game public.games;
  v_mode text;
begin
  select * into v_game from public.games where id = p_game_id and ended_at is null for update;
  if not found then
    raise exception 'Partida indisponível' using errcode = '23514';
  end if;
  select goalkeeper_mode into v_mode from public.peladas where id = v_game.pelada_id;

  if v_mode = 'fixed' and exists (select 1 from public.game_events where game_id = p_game_id) then
    raise exception 'Com goleiro fixo, só dá para trocar os lados antes do primeiro lance' using errcode = '23514';
  end if;

  update public.games set team_a = v_game.team_b, team_b = v_game.team_a where id = p_game_id;

  if v_mode = 'fixed' then
    update public.game_players
    set team_no = case when team_no = v_game.team_a then v_game.team_b else v_game.team_a end
    where game_id = p_game_id and is_goalkeeper and not is_out;
  end if;
end;
$$;

-- Grava todos os tiers de uma vez: [[id, id], [id]] (cada lista em ordem, do melhor para o pior).
create function public.set_tiers(p_pelada_id uuid, p_tiers jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  update public.pelada_players set tier = null, tier_order = null where pelada_id = p_pelada_id;

  update public.pelada_players pp
  set tier = t.tier, tier_order = t.pos
  from (
    select a.i::smallint as tier, b.pos::smallint as pos, b.athlete_id::uuid as athlete_id
    from jsonb_array_elements(p_tiers) with ordinality as a(list, i)
    cross join lateral jsonb_array_elements_text(a.list) with ordinality as b(athlete_id, pos)
  ) t
  where pp.pelada_id = p_pelada_id and pp.athlete_id = t.athlete_id;
end;
$$;

revoke all on function public.add_game_minute(uuid), public.swap_sides(uuid), public.set_tiers(uuid, jsonb)
  from public, anon;
grant execute on function public.add_game_minute(uuid), public.swap_sides(uuid), public.set_tiers(uuid, jsonb)
  to authenticated;
