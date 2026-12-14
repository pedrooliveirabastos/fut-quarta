-- Só o admin do sistema tira o papel de admin de uma pelada, seja rebaixando,
-- seja removendo a pessoa. Admin da pelada continua promovendo jogadores.
create function private.guard_admin_removal()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.role = 'admin'
     and (tg_op = 'DELETE' or new.role <> 'admin')
     and (select auth.uid()) is not null   -- SQL Editor e exclusão de conta passam
     and not public.is_system_admin()
  then
    raise exception 'Só o admin do sistema tira um admin da pelada' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_admin_removal() from public, anon, authenticated;

-- o nome vem depois de "last_admin": o último admin continua recebendo aquele aviso
create trigger group_members_only_system before update or delete on public.group_members
  for each row execute function private.guard_admin_removal();
