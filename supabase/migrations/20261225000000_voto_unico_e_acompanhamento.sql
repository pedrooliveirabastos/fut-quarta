-- =============================================================================
-- Votação: o voto é único (MVP e bagre uma vez por jogador em cada dia de fut) e o
-- admin acompanha quantos já votaram, sem ver quem votou em quem.
-- =============================================================================

-- Até aqui dava para apagar o próprio voto e votar de novo enquanto a votação estava
-- aberta. Sem DELETE, o voto fica; a chave (pelada, quem votou, categoria) já impede o
-- segundo voto. Os votos apagam em cascata junto com a pelada ou o jogador.
drop policy "votos: trocar enquanto aberta" on public.votes;
revoke delete on public.votes from authenticated;

-- Quantos já votaram e quantos podem votar. Só o admin da pelada (ou do sistema) consulta.
-- Vota quem tem conta e está na lista do dia; "já votou" = tem voto em qualquer categoria.
-- Devolve só números: nada de quem votou em quem.
create function public.voting_progress(p_pelada_id uuid)
returns table (voted int, total int)
language sql stable security definer set search_path = '' as $$
  select
    (select count(distinct v.voter_id)::int from public.votes v where v.pelada_id = p_pelada_id),
    (select count(*)::int
       from public.pelada_players pp
       join public.athletes a on a.id = pp.athlete_id
      where pp.pelada_id = p_pelada_id and a.user_id is not null)
  where private.is_group_admin(private.pelada_group_id(p_pelada_id));
$$;
revoke all on function public.voting_progress(uuid) from public, anon;
grant execute on function public.voting_progress(uuid) to authenticated;
