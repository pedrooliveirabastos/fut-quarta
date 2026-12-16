-- Compatibilidade TEMPORÁRIA com o app anterior ao fim do convidado.
--
-- O app publicado antes de "jogador ativo e inativo" ainda seleciona e filtra
-- athletes.is_guest. Sem a coluna, as estatísticas dele quebram entre rodar a
-- migration 20261216000000 e publicar o código novo. Como não há mais convidado,
-- a coluna vale sempre false.
--
-- REMOVER depois que o código novo estiver no ar:
--   alter table public.athletes drop column is_guest;
alter table public.athletes add column is_guest boolean generated always as (false) stored;
