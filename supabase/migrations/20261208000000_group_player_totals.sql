-- Totais por jogador e grupo, somados no banco. Antes o app buscava todas as
-- linhas de player_stats e somava no servidor, e a API corta em 1000 linhas.
-- security_invoker: o RLS de matches e player_stats vale para quem consulta.
create view public.group_player_totals
with (security_invoker = true) as
select m.group_id,
       s.user_id,
       sum(s.goals)::int   as goals,
       sum(s.assists)::int as assists
from public.player_stats s
join public.matches m on m.id = s.match_id
group by m.group_id, s.user_id;

revoke all on public.group_player_totals from anon, authenticated;
grant select on public.group_player_totals to authenticated;
