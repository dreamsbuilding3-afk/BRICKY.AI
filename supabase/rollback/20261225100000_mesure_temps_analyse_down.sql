-- Retour arrière de 20261225100000_mesure_temps_analyse : supprime la vue et remet la liste
-- d'événements de 20261203100000_mesure_conversions (les événements déjà enregistrés restent). Idempotent.
begin;
drop view if exists public.analysis_timing_daily;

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
    'paywall_dismissed'    -- offre du paywall fermée pour de bon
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

commit;
