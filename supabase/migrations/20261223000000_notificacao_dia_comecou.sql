-- Aviso "você está na lista do dia", disparado quando o admin confirma a lista.
-- Função própria (e não claim_notifications): a tarefa agendada chama aquela a cada 5
-- minutos e avisaria o jogador antes de o admin terminar de montar a lista.

alter table public.notifications_sent drop constraint notifications_sent_kind_check;
alter table public.notifications_sent
  add constraint notifications_sent_kind_check check (kind in ('votacao_aberta', 'votacao_acabando', 'dia_comecou'));

-- Marca como enviado e devolve o que falta mandar, uma linha por aparelho.
-- Só dia aberto, só quem está na lista, tem conta, continua na pelada e ativou as
-- notificações. Quem já foi avisado neste dia não recebe de novo (o admin pode
-- confirmar a lista outra vez depois de incluir mais gente).
create function public.claim_day_start(p_pelada_id uuid)
returns table (endpoint text, p256dh text, auth text, pelada_id uuid, day date)
language sql security definer set search_path = '' as $$
  with due as (
    select p.id as pelada_id, p.day, a.user_id
    from public.peladas p
    join public.pelada_players pp on pp.pelada_id = p.id
    join public.athletes a on a.id = pp.athlete_id
    where p.id = p_pelada_id and p.status = 'open'
      and exists (select 1 from public.push_subscriptions s where s.user_id = a.user_id)
      and (exists (select 1 from public.group_members m where m.group_id = p.group_id and m.user_id = a.user_id)
        or exists (select 1 from private.system_admins sa where sa.user_id = a.user_id))
  ),
  claimed as (
    insert into public.notifications_sent (pelada_id, user_id, kind, deadline)
    select d.pelada_id, d.user_id, 'dia_comecou', 'epoch'::timestamptz from due d
    on conflict do nothing
    returning notifications_sent.pelada_id, notifications_sent.user_id
  )
  select s.endpoint, s.p256dh, s.auth, d.pelada_id, d.day
  from claimed c
  join due d on d.pelada_id = c.pelada_id and d.user_id = c.user_id
  join public.push_subscriptions s on s.user_id = d.user_id;
$$;

revoke all on function public.claim_day_start(uuid) from public, anon, authenticated;
grant execute on function public.claim_day_start(uuid) to service_role;
