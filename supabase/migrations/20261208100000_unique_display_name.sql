-- Login por nome ou e-mail: o nome passa a ser único, ignorando maiúsculas,
-- acentos e espaços repetidos ("Drepo", " drepo " e "DRÉPO" são o mesmo).
create extension if not exists unaccent with schema extensions;

create function private.name_key(p_name text)
returns text language sql immutable parallel safe set search_path = '' as $$
  select lower(extensions.unaccent(
    'extensions.unaccent'::regdictionary,
    btrim(regexp_replace(p_name, '\s+', ' ', 'g'))
  ));
$$;
revoke all on function private.name_key(text) from public, anon;
-- necessário porque o índice é calculado quando o usuário edita o próprio nome
grant execute on function private.name_key(text) to authenticated;

create unique index profiles_display_name_key on public.profiles (private.name_key(display_name));

-- "@" é o que diferencia e-mail de nome na tela de login.
alter table public.profiles
  add constraint profiles_display_name_sem_arroba check (position('@' in display_name) = 0);

-- Nome informado e repetido: o cadastro falha. Sem nome informado (conta criada
-- pelo painel, ou login social no futuro): gera um nome livre.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_given text;
  v_default_group uuid;
begin
  v_given := nullif(btrim(coalesce(
    new.raw_user_meta_data ->> 'display_name',
    new.raw_user_meta_data ->> 'full_name',   -- Google (futuro)
    new.raw_user_meta_data ->> 'name'
  )), '');
  v_name := btrim(left(replace(coalesce(v_given, split_part(new.email, '@', 1)), '@', ''), 40));
  if char_length(v_name) < 2 then
    v_name := 'Jogador';
  end if;

  if v_given is null and exists (
    select 1 from public.profiles p where private.name_key(p.display_name) = private.name_key(v_name)
  ) then
    v_name := left(v_name, 33) || ' ' || left(new.id::text, 6);
  end if;

  insert into public.profiles (id, display_name) values (new.id, v_name);

  select g.id into v_default_group from public.groups g where g.is_default limit 1;
  if v_default_group is not null then
    insert into public.group_members (group_id, user_id, role)
    values (v_default_group, new.id, 'player');
  end if;

  return new;
end;
$$;

-- Usadas SÓ pelo servidor do app (secret key). anon e authenticated não executam:
-- ninguém descobre o e-mail de outra pessoa pela API.
create function public.login_email(p_name text)
returns text language sql stable security definer set search_path = '' as $$
  select u.email::text
  from public.profiles p
  join auth.users u on u.id = p.id
  where private.name_key(p.display_name) = private.name_key(p_name);
$$;

create function public.display_name_taken(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where private.name_key(p.display_name) = private.name_key(p_name)
  );
$$;

revoke all on function public.login_email(text), public.display_name_taken(text) from public, anon, authenticated;
grant execute on function public.login_email(text), public.display_name_taken(text) to service_role;
