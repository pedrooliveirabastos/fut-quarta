-- Pelada = o dia de futebol. As partidas (jogos curtos) entram em etapas futuras.
-- Só adiciona: as tabelas antigas (matches etc.) continuam até a publicação.
create type public.pelada_status as enum ('open', 'closed');

create table public.peladas (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  day        date not null check (day between date '2020-01-01' and date '2100-12-31'),
  status     public.pelada_status not null default 'open',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- uma pelada por dia em cada grupo
  unique (group_id, day)
);

-- created_by é sempre quem criou; a pelada não muda de grupo.
create function private.guard_pelada()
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
revoke all on function private.guard_pelada() from public, anon, authenticated;

create trigger peladas_guard before insert or update on public.peladas
  for each row execute function private.guard_pelada();
create trigger peladas_updated_at before update on public.peladas
  for each row execute function private.set_updated_at();

revoke all on public.peladas from anon, authenticated;
grant select, delete on public.peladas to authenticated;
grant insert (group_id, day) on public.peladas to authenticated;
grant update (day, status) on public.peladas to authenticated;

alter table public.peladas enable row level security;

create policy "peladas: membros veem"
  on public.peladas for select to authenticated
  using (private.is_group_member(group_id));

create policy "peladas: admin cria"
  on public.peladas for insert to authenticated
  with check (private.is_group_admin(group_id));

create policy "peladas: admin edita"
  on public.peladas for update to authenticated
  using (private.is_group_admin(group_id))
  with check (private.is_group_admin(group_id));

create policy "peladas: admin apaga"
  on public.peladas for delete to authenticated
  using (private.is_group_admin(group_id));
