-- Entrar também pelo apelido, e convidado não usa nome de conta.

-- Como o apelido passa a servir de login, ninguém pode trocar o nome ou o
-- apelido para o nome ou o apelido de outra pessoa.
create function private.guard_profile_names()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.display_name is distinct from old.display_name and exists (
    select 1 from public.profiles p
    where p.id <> new.id and private.name_key(p.nickname) = private.name_key(new.display_name)
  ) then
    raise exception 'display_name já usado como apelido' using errcode = '23505';
  end if;
  if new.nickname is distinct from old.nickname and exists (
    select 1 from public.profiles p
    where p.id <> new.id and private.name_key(p.display_name) = private.name_key(new.nickname)
  ) then
    raise exception 'nickname já usado como nome' using errcode = '23505';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_profile_names() from public, anon, authenticated;
create trigger profiles_guard_names before update of display_name, nickname on public.profiles
  for each row execute function private.guard_profile_names();

-- Nome primeiro: contas antigas podem ter um apelido igual ao nome de outra.
create or replace function public.login_email(p_name text)
returns text language sql stable security definer set search_path = '' as $$
  select u.email::text
  from public.profiles p
  join auth.users u on u.id = p.id
  where private.name_key(p.display_name) = private.name_key(p_name)
     or private.name_key(p.nickname) = private.name_key(p_name)
  order by (private.name_key(p.display_name) = private.name_key(p_name)) desc
  limit 1;
$$;

-- Quem tem conta entra na pelada em "Jogadores", não como convidado.
create function private.guard_guest_name()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.is_guest and public.display_name_taken(new.name) then
    raise exception 'Nome de uma conta' using errcode = 'FQ001';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_guest_name() from public, anon, authenticated;
create trigger athletes_guard_guest_name before insert or update of name on public.athletes
  for each row execute function private.guard_guest_name();
