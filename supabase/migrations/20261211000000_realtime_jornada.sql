-- Realtime da jornada: quem acompanha uma pelada recebe o aviso de que algo
-- mudou (gol, troca, relógio, presença) e recarrega a tela, em vez de ficar
-- consultando o servidor a cada poucos segundos.
--
-- O RLS vale também para o Realtime: só membros do grupo recebem as mudanças.
-- Exceção conhecida do Supabase: DELETE não passa pelo RLS e chega a todo
-- assinante da tabela, mas só com a chave primária (ids, sem nomes ou placar).
alter publication supabase_realtime
  add table public.peladas, public.pelada_players, public.games, public.game_events, public.game_players;
