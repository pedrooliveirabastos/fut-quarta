-- Notificações push da votação: aparelhos inscritos, registro do que já saiu
-- (para não repetir) e a tarefa agendada que chama o app.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- O servidor do app faz POST no endpoint, por isso só serviços de push conhecidos.
create table public.push_subscriptions (
  endpoint   text primary key check (
    length(endpoint) <= 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'
  ),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  p256dh     text not null check (length(p256dh) between 1 and 200),
  auth       text not null check (length(auth) between 1 and 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table public.notifications_sent (
  pelada_id uuid not null references public.peladas (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  kind      text not null check (kind in ('votacao_aberta', 'votacao_acabando')),
  -- prazo a que o lembrete se refere ('epoch' no aviso de abertura, que sai uma vez só)
  deadline  timestamptz not null,
  sent_at   timestamptz not null default now(),
  primary key (pelada_id, user_id, kind, deadline)
);

alter table public.push_subscriptions enable row level security;
alter table public.notifications_sent enable row level security;
revoke all on public.push_subscriptions, public.notifications_sent from anon, authenticated;
grant select, delete on public.push_subscriptions to service_role;

-- O aparelho passa a ser de quem está logado nele (troca de conta no mesmo celular).
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sem sessão' using errcode = '42501';
  end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, (select auth.uid()), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

create function public.delete_push_subscription(p_endpoint text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = (select auth.uid());
$$;

-- Marca como enviado e devolve o que falta mandar, uma linha por aparelho.
-- Só quem jogou o dia, tem conta, continua na pelada e ativou as notificações.
create function public.claim_notifications(p_pelada_id uuid default null)
returns table (
  endpoint text, p256dh text, auth text, pelada_id uuid, day date, kind text,
  voted_mvp boolean, voted_bagre boolean, games int, goals int, assists int, wins int
) language sql security definer set search_path = '' as $$
  with due as (
    select p.id as pelada_id, p.group_id, p.day, a.id as athlete_id, a.user_id,
      case when p.voting_closes_at > now() + interval '2 hours' then 'votacao_aberta' else 'votacao_acabando' end as kind,
      case when p.voting_closes_at > now() + interval '2 hours' then 'epoch'::timestamptz else p.voting_closes_at end as deadline,
      exists (select 1 from public.votes v where v.pelada_id = p.id and v.voter_id = a.user_id and v.category = 'mvp') as voted_mvp,
      exists (select 1 from public.votes v where v.pelada_id = p.id and v.voter_id = a.user_id and v.category = 'bagre') as voted_bagre
    from public.peladas p
    join public.pelada_players pp on pp.pelada_id = p.id
    join public.athletes a on a.id = pp.athlete_id
    where p.status = 'closed' and p.voting_closes_at > now()
      and (p_pelada_id is null or p.id = p_pelada_id)
      and exists (select 1 from public.push_subscriptions s where s.user_id = a.user_id)
      and (exists (select 1 from public.group_members m where m.group_id = p.group_id and m.user_id = a.user_id)
        or exists (select 1 from private.system_admins sa where sa.user_id = a.user_id))
  ),
  claimed as (
    insert into public.notifications_sent (pelada_id, user_id, kind, deadline)
    select d.pelada_id, d.user_id, d.kind, d.deadline from due d
    where d.kind = 'votacao_aberta' or not (d.voted_mvp and d.voted_bagre)
    on conflict do nothing
    returning notifications_sent.pelada_id, notifications_sent.user_id, notifications_sent.kind
  )
  select s.endpoint, s.p256dh, s.auth, d.pelada_id, d.day, d.kind, d.voted_mvp, d.voted_bagre,
    coalesce(st.games, 0), coalesce(st.goals, 0), coalesce(st.assists, 0), coalesce(st.wins, 0)
  from claimed c
  join due d on d.pelada_id = c.pelada_id and d.user_id = c.user_id and d.kind = c.kind
  join public.push_subscriptions s on s.user_id = d.user_id
  left join lateral (
    select x.games, x.goals, x.assists, x.wins
    from public.athlete_stats(d.group_id, null, null, d.pelada_id) x
    where x.athlete_id = d.athlete_id
  ) st on true;
$$;

revoke all on function public.save_push_subscription(text, text, text), public.delete_push_subscription(text),
  public.claim_notifications(uuid) from public, anon, authenticated;
grant execute on function public.save_push_subscription(text, text, text), public.delete_push_subscription(text) to authenticated;
grant execute on function public.claim_notifications(uuid) to service_role;

-- Endereço do app publicado (chave 'app_url'). Sem ele a tarefa não faz nada.
create table private.config (
  key   text primary key,
  value text not null
);
revoke all on private.config from public, anon, authenticated;

-- A rota é aberta: só dispara o que já está vencido, uma vez.
select cron.schedule('notificacoes-votacao', '*/5 * * * *', $$
  select net.http_post(url := value || '/api/notificacoes', timeout_milliseconds := 20000)
  from private.config where key = 'app_url'
$$);
