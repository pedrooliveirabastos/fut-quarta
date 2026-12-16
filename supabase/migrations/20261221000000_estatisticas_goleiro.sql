-- Estatísticas separadas por função: cada partida conta na função que o jogador teve nela
-- (goleiro ou linha). Resultado do goleiro = resultado do time que ele defendeu.
-- Colunas antigas ficam como estavam; as novas vêm no fim.
--   wins/draws/losses  : só partidas na linha (como antes)
--   goals/assists      : total (linha + goleiro)
drop function public.athlete_stats(uuid, date, date, uuid);
create function public.athlete_stats(p_group_id uuid, p_from date default null, p_to date default null, p_pelada_id uuid default null)
returns table (
  athlete_id uuid, name text, user_id uuid,
  days int, games int, field_games int, wins int, draws int, losses int,
  goals int, assists int, clean_sheets int, penalty_saves int,
  field_goals int, field_assists int,
  gk_games int, gk_wins int, gk_draws int, gk_losses int, gk_goals int, gk_assists int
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
    select x.athlete_id,
      (sum(x.goal) filter (where not x.gk))::int as f_goals,
      (sum(x.goal) filter (where x.gk))::int as g_goals,
      (sum(x.assist) filter (where not x.gk))::int as f_assists,
      (sum(x.assist) filter (where x.gk))::int as g_assists,
      sum(x.save)::int as saves
    from (
      select e.athlete_id, coalesce(gp.is_goalkeeper, false) as gk,
        (e.kind = 'goal')::int as goal, 0 as assist, (e.kind = 'penalty_save')::int as save
      from public.game_events e
      join g on g.id = e.game_id
      left join public.game_players gp on gp.game_id = e.game_id and gp.athlete_id = e.athlete_id
      where e.athlete_id is not null
      union all
      select e.assist_id, coalesce(gp.is_goalkeeper, false), 0, 1, 0
      from public.game_events e
      join g on g.id = e.game_id
      left join public.game_players gp on gp.game_id = e.game_id and gp.athlete_id = e.assist_id
      where e.assist_id is not null
    ) x group by x.athlete_id
  )
  select a.id, a.name, a.user_id,
    count(distinct pl.pelada_id)::int,
    count(*)::int,
    count(*) filter (where not pl.is_goalkeeper)::int,
    count(*) filter (where not pl.is_goalkeeper and pl.mine > pl.theirs)::int,
    count(*) filter (where not pl.is_goalkeeper and pl.mine = pl.theirs)::int,
    count(*) filter (where not pl.is_goalkeeper and pl.mine < pl.theirs)::int,
    (coalesce(max(ev.f_goals), 0) + coalesce(max(ev.g_goals), 0))::int,
    (coalesce(max(ev.f_assists), 0) + coalesce(max(ev.g_assists), 0))::int,
    count(*) filter (where pl.is_goalkeeper and pl.theirs = 0)::int,
    coalesce(max(ev.saves), 0),
    coalesce(max(ev.f_goals), 0), coalesce(max(ev.f_assists), 0),
    count(*) filter (where pl.is_goalkeeper)::int,
    count(*) filter (where pl.is_goalkeeper and pl.mine > pl.theirs)::int,
    count(*) filter (where pl.is_goalkeeper and pl.mine = pl.theirs)::int,
    count(*) filter (where pl.is_goalkeeper and pl.mine < pl.theirs)::int,
    coalesce(max(ev.g_goals), 0), coalesce(max(ev.g_assists), 0)
  from played pl
  join public.athletes a on a.id = pl.athlete_id
  left join ev on ev.athlete_id = pl.athlete_id
  group by a.id;
$$;
revoke all on function public.athlete_stats(uuid, date, date, uuid) from public, anon;
grant execute on function public.athlete_stats(uuid, date, date, uuid) to authenticated;
