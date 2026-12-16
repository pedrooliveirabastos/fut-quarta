-- Remove a coluna de compatibilidade criada em 20261216000001.
--
-- O app que lia athletes.is_guest saiu do ar: o fluxo de jogador ativo/inativo já está em main
-- e nenhuma função, view ou política usa a coluna. Sem "cascade": se algo ainda dependesse
-- dela, a migration falharia em vez de apagar o que depende.
alter table public.athletes drop column is_guest;
