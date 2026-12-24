-- =============================================================================
-- Cores dos times (coletes) por dia de fut. O admin escolhe de uma paleta fechada;
-- o dia novo começa com as cores do último dia da mesma pelada.
-- =============================================================================

-- {"1": "laranja", "2": "azul", ...}. Vazio = cores padrão do app.
alter table public.peladas add column team_colors jsonb not null default '{}'::jsonb;
grant update (team_colors) on public.peladas to authenticated;

create function private.guard_team_colors()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_palette constant text[] := array['laranja', 'azul', 'amarelo', 'vermelho', 'roxo', 'preto', 'verde', 'rosa', 'celeste', 'branco'];
  v_key text;
  v_value text;
begin
  -- dia novo: herda as cores do último dia da pelada
  if tg_op = 'INSERT' and new.team_colors = '{}'::jsonb then
    select p.team_colors into new.team_colors
    from public.peladas p where p.group_id = new.group_id
    order by p.day desc limit 1;
    new.team_colors := coalesce(new.team_colors, '{}'::jsonb);
  end if;

  if tg_op = 'UPDATE' and new.team_colors is not distinct from old.team_colors then
    return new;
  end if;

  if jsonb_typeof(new.team_colors) <> 'object' then
    raise exception 'Cores dos times inválidas' using errcode = '23514';
  end if;
  for v_key, v_value in select key, value #>> '{}' from jsonb_each(new.team_colors) loop
    if v_key not in ('1', '2', '3', '4', '5', '6') or v_value is null or not (v_value = any (v_palette)) then
      raise exception 'Cores dos times inválidas' using errcode = '23514';
    end if;
  end loop;
  -- dois times não usam a mesma cor
  if (select count(distinct value) from jsonb_each_text(new.team_colors)) <> (select count(*) from jsonb_each_text(new.team_colors)) then
    raise exception 'Dois times não podem ter a mesma cor' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_team_colors() from public, anon, authenticated;

create trigger peladas_team_colors before insert or update of team_colors on public.peladas
  for each row execute function private.guard_team_colors();
