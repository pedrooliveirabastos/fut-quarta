-- Regras do dia: duração da primeira partida e desempate "sai quem está há mais tempo".
-- Só vale para os próximos dias: first_duration_min vazio = igual à duração das demais.

alter table public.group_rules add column first_duration_min smallint
  check (first_duration_min between 1 and 60);
alter table public.peladas add column first_duration_min smallint
  check (first_duration_min between 1 and 60);

alter table public.group_rules drop constraint group_rules_tie_rule_check;
alter table public.group_rules add constraint group_rules_tie_rule_check
  check (tie_rule in ('choose', 'both_out', 'longest'));
alter table public.peladas drop constraint peladas_tie_rule_check;
alter table public.peladas add constraint peladas_tie_rule_check
  check (tie_rule in ('choose', 'both_out', 'longest'));

grant update (first_duration_min) on public.peladas to authenticated;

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
  elsif (new.duration_min, new.first_duration_min, new.goal_limit, new.first_goal_limit, new.tie_rule)
          is distinct from (old.duration_min, old.first_duration_min, old.goal_limit, old.first_goal_limit, old.tie_rule)
        and exists (select 1 from public.games g where g.pelada_id = new.id) then
    raise exception 'As regras do dia não mudam depois que o jogo começa' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- A primeira partida usa a duração própria, se houver.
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
  values (p_pelada_id, v_number, p_team_a, p_team_b,
    case when v_number = 1 then coalesce(v_pelada.first_duration_min, v_pelada.duration_min)
         else v_pelada.duration_min end * 60,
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

-- Empate com a regra "sai quem está há mais tempo": sai o time com mais partidas
-- seguidas (contando esta). Se os dois têm o mesmo número, `stays` fica vazio e o
-- admin escolhe quem sai.
create or replace function public.end_game(p_game_id uuid)
returns void language plpgsql set search_path = '' as $$
declare
  v_game public.games;
  v_a int;
  v_b int;
  v_teams smallint;
  v_rule text;
  v_streak_a int;
  v_streak_b int;
  v_stays smallint;
begin
  select * into v_game from public.games where id = p_game_id for update;
  if not found or v_game.ended_at is not null then
    return;
  end if;
  select count(*) filter (where team_no = v_game.team_a and kind <> 'penalty_save'),
         count(*) filter (where team_no = v_game.team_b and kind <> 'penalty_save')
    into v_a, v_b from public.game_events where game_id = p_game_id;
  select team_count, tie_rule into v_teams, v_rule from public.peladas where id = v_game.pelada_id;

  v_stays := case when v_a > v_b then v_game.team_a
                  when v_b > v_a then v_game.team_b
                  -- com só 2 times não há o que decidir no empate
                  when v_teams = 2 then v_game.team_a end;

  if v_a = v_b and v_teams > 2 and v_rule = 'longest' then
    select count(*) into v_streak_a from public.games g
    where g.pelada_id = v_game.pelada_id and g.number <= v_game.number
      and g.number > coalesce((
        select max(x.number) from public.games x
        where x.pelada_id = g.pelada_id and x.number <= v_game.number
          and x.team_a <> v_game.team_a and x.team_b <> v_game.team_a), 0);
    select count(*) into v_streak_b from public.games g
    where g.pelada_id = v_game.pelada_id and g.number <= v_game.number
      and g.number > coalesce((
        select max(x.number) from public.games x
        where x.pelada_id = g.pelada_id and x.number <= v_game.number
          and x.team_a <> v_game.team_b and x.team_b <> v_game.team_b), 0);
    v_stays := case when v_streak_a > v_streak_b then v_game.team_b
                    when v_streak_b > v_streak_a then v_game.team_a end;
  end if;

  update public.games set
    elapsed_ms = case when running_since is null then elapsed_ms
                 else elapsed_ms + (extract(epoch from (now() - running_since)) * 1000)::int end,
    running_since = null,
    ended_at = now(),
    stays = v_stays
  where id = p_game_id;
end;
$$;
