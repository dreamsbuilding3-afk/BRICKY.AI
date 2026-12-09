-- Photos des biens (« Mes biens ») : une photo par bien, choisie par le client.
-- Stockage privé `property-photos`, rangement <user>/<bien>.jpg.
-- Chaque client ne lit, n'envoie et ne supprime que ses propres photos,
-- et n'envoie une photo que pour un bien qui lui appartient. Ouvert à tous les plans.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-photos', 'property-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists property_photos_select_own on storage.objects;
create policy property_photos_select_own on storage.objects
  for select to authenticated
  using (bucket_id = 'property-photos' and (storage.foldername(name))[1] = (auth.uid())::text);

drop policy if exists property_photos_insert_own on storage.objects;
create policy property_photos_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'property-photos'
    and (storage.foldername(name))[1] = (auth.uid())::text
    and exists (
      select 1 from public.properties p
      where p.user_id = auth.uid() and p.id::text = split_part(storage.filename(name), '.', 1)
    )
  );

drop policy if exists property_photos_update_own on storage.objects;
create policy property_photos_update_own on storage.objects
  for update to authenticated
  using (bucket_id = 'property-photos' and (storage.foldername(name))[1] = (auth.uid())::text)
  with check (
    bucket_id = 'property-photos'
    and (storage.foldername(name))[1] = (auth.uid())::text
    and exists (
      select 1 from public.properties p
      where p.user_id = auth.uid() and p.id::text = split_part(storage.filename(name), '.', 1)
    )
  );

drop policy if exists property_photos_delete_own on storage.objects;
create policy property_photos_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'property-photos' and (storage.foldername(name))[1] = (auth.uid())::text);

commit;
