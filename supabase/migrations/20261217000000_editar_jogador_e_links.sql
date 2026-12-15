-- Admin corrige nome e apelido de jogador sem conta, vê e cancela links de primeiro acesso.

-- Só enquanto o jogador não tem conta: depois, o dono edita o próprio perfil.
create function public.update_player(p_user_id uuid, p_name text, p_nickname text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_nick text := btrim(coalesce(p_nickname, ''));
begin
  if not private.is_admin_of_user(p_user_id) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id and p.activated_at is null) then
    raise exception 'Esse jogador já tem conta' using errcode = '23514';
  end if;
  if char_length(v_name) not between 2 and 40 or position('@' in v_name) > 0 then
    raise exception 'Nome inválido' using errcode = '23514';
  end if;
  if v_nick !~ '^[0-9A-Za-zÀ-ÖØ-öø-ÿ]{2,40}$' then
    raise exception 'Apelido inválido' using errcode = '23514';
  end if;
  -- nome e apelido valem como login: não podem ser de outra pessoa
  if exists (
    select 1 from public.profiles p
    where p.id <> p_user_id
      and private.name_key(v_name) in (private.name_key(p.display_name), private.name_key(p.nickname))
  ) then
    raise exception 'Esse nome já existe' using errcode = '23505', detail = 'name';
  end if;
  if exists (
    select 1 from public.profiles p
    where p.id <> p_user_id
      and private.name_key(v_nick) in (private.name_key(p.display_name), private.name_key(p.nickname))
  ) then
    raise exception 'Esse apelido já existe' using errcode = '23505', detail = 'nickname';
  end if;

  -- o gatilho profiles_sync_athlete acerta o nome do atleta em cada pelada
  update public.profiles set display_name = v_name, nickname = v_nick where id = p_user_id;
end;
$$;
revoke all on function public.update_player(uuid, text, text) from public, anon;
grant execute on function public.update_player(uuid, text, text) to authenticated;

-- Cancela o link de primeiro acesso.
create function public.revoke_player_invite(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin_of_user(p_user_id) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  delete from private.player_invites where user_id = p_user_id;
end;
$$;
revoke all on function public.revoke_player_invite(uuid) from public, anon;
grant execute on function public.revoke_player_invite(uuid) to authenticated;

-- Quais destes jogadores têm um link vivo (só os que o admin administra).
create function public.invited_players(p_ids uuid[])
returns setof uuid language sql stable security definer set search_path = '' as $$
  select i.user_id
  from private.player_invites i
  where i.user_id = any (p_ids)
    and i.expires_at > now()
    and private.is_admin_of_user(i.user_id);
$$;
revoke all on function public.invited_players(uuid[]) from public, anon;
grant execute on function public.invited_players(uuid[]) to authenticated;
