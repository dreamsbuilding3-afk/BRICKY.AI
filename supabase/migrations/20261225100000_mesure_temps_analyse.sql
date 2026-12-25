-- =============================================================================
-- Mesure du temps des analyses : vérifier la promesse « en 30 s » de l'accueil.
--
-- Après chaque analyse achat, le site envoie un événement anonyme « analysis_timing »
-- (même circuit que la mesure des conversions, 20261203100000_mesure_conversions) :
-- - total_ms : du clic sur « Lancer l'analyse » à la réponse, vu par l'utilisateur ;
-- - server_ms : temps passé sur le serveur ;
-- - geocode_ms, ingest_ms, dvf_ms, rent_ms, distances_ms : durée de chaque étape.
-- Aucune donnée personnelle (pas d'utilisateur, pas d'adresse, pas d'IP).
--
-- Cette migration ajoute seulement « analysis_timing » à la liste des événements
-- acceptés, et une vue de lecture : analysis_timing_daily.
-- Avant cette migration, les événements sont ignorés sans erreur.
--
-- Idempotente. Retour arrière :
-- supabase/rollback/20261225100000_mesure_temps_analyse_down.sql
-- =============================================================================

begin;

create or replace function public.track_marketing_event(
  p_event   text,
  p_session uuid,
  p_path    text  default null,
  p_props   jsonb default '{}'::jsonb
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_props jsonb := '{}'::jsonb;
  k text;
  v jsonb;
begin
  -- Seuls les événements connus sont gardés ; le reste est ignoré sans erreur.
  if p_session is null or p_event is null or p_event not in (
    'pricing_view',        -- page Tarifs ouverte
    'plan_click',          -- clic sur un forfait (plan, billing, from)
    'pack_click',          -- clic vers le Pack 3 analyses (from)
    'downsell_shown',      -- offre de repli montrée (trigger)
    'downsell_dismissed',  -- offre de repli refusée (how)
    'checkout_view',       -- page de paiement ouverte (plan, billing, source)
    'paywall_shown',       -- résultat d'analyse verrouillé, offre Pro montrée
    'paywall_last_shown',  -- « Juste ce bien ? » : pack proposé après fermeture
    'paywall_pro_click',   -- clic « Débloquer mon analyse » (billing)
    'paywall_dismissed',   -- offre du paywall fermée pour de bon
    'analysis_timing'      -- durée d'une analyse achat (total_ms, server_ms, durée de chaque étape)
  ) then
    return;
  end if;

  -- Propriétés : texte court, nombre ou booléen uniquement, 8 clés au plus.
  if p_props is not null and jsonb_typeof(p_props) = 'object' then
    for k, v in select key, value from jsonb_each(p_props) limit 8 loop
      if char_length(k) <= 24 then
        if jsonb_typeof(v) = 'string' then
          v_props := v_props || jsonb_build_object(k, left(v #>> '{}', 60));
        elsif jsonb_typeof(v) in ('number', 'boolean') then
          v_props := v_props || jsonb_build_object(k, v);
        end if;
      end if;
    end loop;
  end if;

  -- Anti-inondation : 120 événements par visite et par heure.
  if (select count(*) from public.marketing_events
       where session_id = p_session and created_at > now() - interval '1 hour') >= 120 then
    return;
  end if;

  insert into public.marketing_events (event, session_id, path, props)
  values (p_event, p_session, left(p_path, 200), v_props);
end;
$$;

revoke all on function public.track_marketing_event(text, uuid, text, jsonb) from public;
grant execute on function public.track_marketing_event(text, uuid, text, jsonb) to anon, authenticated;

-- Lecture : par jour, nombre d'analyses mesurées, médiane, 90e centile, et part sous 30 s.
create or replace view public.analysis_timing_daily
with (security_invoker = true) as
select
  (created_at at time zone 'Europe/Paris')::date                                        as jour,
  count(*)                                                                              as analyses,
  round((percentile_cont(0.5) within group (order by (props ->> 'total_ms')::numeric))::numeric / 1000, 1) as mediane_s,
  round((percentile_cont(0.9) within group (order by (props ->> 'total_ms')::numeric))::numeric / 1000, 1) as p90_s,
  round(max((props ->> 'total_ms')::numeric) / 1000, 1)                                  as max_s,
  round(100.0 * avg(case when (props ->> 'total_ms')::numeric <= 30000 then 1 else 0 end), 0) as pct_sous_30s,
  round(avg((props ->> 'dvf_ms')::numeric) / 1000, 1)                                    as dvf_moy_s,
  round(avg((props ->> 'distances_ms')::numeric) / 1000, 1)                              as distances_moy_s
from public.marketing_events
where event = 'analysis_timing' and jsonb_typeof(props -> 'total_ms') = 'number'
group by 1;

revoke all on public.analysis_timing_daily from public, anon, authenticated;

comment on view public.analysis_timing_daily is
  'Temps des analyses par jour (heure de Paris). Exemple : select * from analysis_timing_daily order by jour desc limit 14;';

commit;
