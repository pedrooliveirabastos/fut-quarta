-- =============================================================================
-- Foto de perfil. Só quem tem conta tem foto; ela é do jogador e vale em todas as peladas.
-- Duas versões num bucket privado: 96 px (listas) e 256 px (perfil). O app serve a imagem
-- por uma rota própria com endereço fixo por versão (cache longo no navegador).
-- =============================================================================

-- avatar_v: número da versão da foto (null = sem foto). Cada troca sobe a versão, o que muda
-- o endereço da imagem e faz o navegador baixar a nova. A coluna avatar_url nunca foi usada.
alter table public.profiles drop column avatar_url;
alter table public.profiles add column avatar_v int check (avatar_v is null or avatar_v > 0);
grant update (avatar_v) on public.profiles to authenticated;

-- Bucket privado. Só JPEG, até 100 KB por arquivo (as fotos reduzidas têm poucos KB).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', false, 102400, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 102400, allowed_mime_types = array['image/jpeg'];

-- Arquivos: <id do usuário>/96.jpg e <id do usuário>/256.jpg.
-- Ver: o dono e quem divide pelada com ele. Gravar e apagar: só o dono, só esses dois nomes.
create policy "avatares: ver de quem divide pelada" on storage.objects for select to authenticated
  using (
    bucket_id = 'avatares'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or private.shares_group_with(((storage.foldername(name))[1])::uuid)
    )
  );
create policy "avatares: dono envia" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatares'
    and name in ((select auth.uid())::text || '/96.jpg', (select auth.uid())::text || '/256.jpg')
  );
create policy "avatares: dono troca" on storage.objects for update to authenticated
  using (
    bucket_id = 'avatares'
    and name in ((select auth.uid())::text || '/96.jpg', (select auth.uid())::text || '/256.jpg')
  )
  with check (
    bucket_id = 'avatares'
    and name in ((select auth.uid())::text || '/96.jpg', (select auth.uid())::text || '/256.jpg')
  );
create policy "avatares: dono remove" on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatares'
    and name in ((select auth.uid())::text || '/96.jpg', (select auth.uid())::text || '/256.jpg')
  );
