-- =============================================================================
-- Mesure des conversions (anonyme) : Tarifs → forfait / pack → paiement.
--
-- Le site envoie de petits événements (« la page Tarifs a été vue », « clic sur
-- le forfait Pro », « offre de repli montrée »…) pour savoir ce qui fait acheter.
--
-- Anonyme par construction :
-- - aucune donnée personnelle : pas d'utilisateur, pas d'e-mail, pas d'adresse IP ;
-- - un identifiant de visite tiré au hasard, gardé le temps de l'onglet
--   (sessionStorage), jamais un cookie ;
-- - le navigateur qui envoie « Do Not Track » ou « Global Privacy Control » n'envoie rien.
--
-- Écriture : uniquement par la fonction track_marketing_event (clé publique),
-- qui n'accepte que les événements connus, tronque ce qui est trop long et
-- limite chaque visite à 120 événements par heure. Personne ne peut lire la
-- table avec la clé publique : les chiffres se lisent dans Supabase (SQL Editor),
-- avec la vue marketing_funnel_daily.
--
-- Idempotente. Retour arrière :
-- supabase/rollback/20261203100000_mesure_conversions_down.sql
-- =============================================================================

begin;

create table if not exists public.marketing_events (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  event      text not null,
  session_id uuid not null,
  path       text,
  props      jsonb not null default '{}'::jsonb,
  constraint marketing_events_event_len check (char_length(event) <= 40),
  constraint marketing_events_path_len  check (path is null or char_length(path) <= 200),
  constraint marketing_events_props_obj check (jsonb_typeof(props) = 'object'),
  constraint marketing_events_props_len check (pg_column_size(props) <= 2048)
);

comment on table public.marketing_events is
  'Événements anonymes du parcours d''achat (aucune donnée personnelle). Écrits par track_marketing_event, lus dans le SQL Editor.';

create index if not exists marketing_events_created_idx on public.marketing_events (created_at desc);
create index if not exists marketing_events_event_idx   on public.marketing_events (event, created_at desc);
create index if not exists marketing_events_session_idx on public.marketing_events (session_id, created_at desc);

-- Aucun accès direct avec la clé publique : ni lecture, ni écriture.
alter table public.marketing_events enable row level security;
revoke all on public.marketing_events from public, anon, authenticated;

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

-- Lecture : un jour, un événement, un forfait / une origine → nombre d'événements et de visites.
-- security_invoker : avec la clé publique, la vue ne montre rien (pas de droit sur la table).
create or replace view public.marketing_funnel_daily
with (security_invoker = true) as
select
  (created_at at time zone 'Europe/Paris')::date              as jour,
  event,
  coalesce(props ->> 'plan', props ->> 'from', props ->> 'trigger', props ->> 'how') as detail,
  count(*)                                                     as evenements,
  count(distinct session_id)                                   as visites
from public.marketing_events
group by 1, 2, 3;

revoke all on public.marketing_funnel_daily from public, anon, authenticated;

comment on view public.marketing_funnel_daily is
  'Entonnoir par jour (heure de Paris). Exemple : select * from marketing_funnel_daily where jour >= current_date - 7 order by jour desc, event;';

commit;
