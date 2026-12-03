-- Retour arrière de 20261203100000_mesure_conversions : supprime la mesure des conversions
-- (vue, fonction et table, avec les événements déjà enregistrés). Idempotent.
begin;
drop view if exists public.marketing_funnel_daily;
drop function if exists public.track_marketing_event(text, uuid, text, jsonb);
drop table if exists public.marketing_events;
commit;
