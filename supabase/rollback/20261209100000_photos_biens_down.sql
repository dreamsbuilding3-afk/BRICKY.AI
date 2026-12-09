-- Retour arrière de 20261209100000_photos_biens : retire les règles d'accès.
-- Le stockage `property-photos` et les photos déjà envoyées sont conservés
-- (à supprimer à la main dans Supabase > Storage si besoin).
begin;
drop policy if exists property_photos_select_own on storage.objects;
drop policy if exists property_photos_insert_own on storage.objects;
drop policy if exists property_photos_update_own on storage.objects;
drop policy if exists property_photos_delete_own on storage.objects;
commit;
