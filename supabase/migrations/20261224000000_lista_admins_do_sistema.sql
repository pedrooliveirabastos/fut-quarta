-- Quais destes usuários são admin do sistema. A tabela fica no schema privado (a API não a
-- lê), então a tela de Usuários pergunta por esta função, que só o admin do sistema usa.
create function public.system_admins_among(p_ids uuid[])
returns setof uuid language sql stable security definer set search_path = '' as $$
  select s.user_id
  from private.system_admins s
  where s.user_id = any (p_ids)
    and public.is_system_admin();
$$;
revoke all on function public.system_admins_among(uuid[]) from public, anon;
grant execute on function public.system_admins_among(uuid[]) to authenticated;
