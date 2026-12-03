-- Tests de la migration « mesure des conversions » (événements anonymes).
\set ON_ERROR_STOP on
\o /dev/null

create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'ÉCHEC : %', msg; end if;
  raise notice 'ok  %', msg;
end $$;
create or replace function pg_temp.assert_fails(q text, msg text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'ok  % (refusé : %)', msg, sqlerrm; return; end;
  raise exception 'ÉCHEC : % (la requête aurait dû être refusée)', msg;
end $$;

reset role;
delete from public.marketing_events;

-- Visiteur anonyme (clé publique)
set role anon;
select public.track_marketing_event('pricing_view', '11111111-1111-1111-1111-111111111111', '/pricing', '{}');
select public.track_marketing_event('plan_click', '11111111-1111-1111-1111-111111111111', '/pricing', '{"plan":"pro","billing":"yearly","from":"card"}');
select public.track_marketing_event('evenement_inconnu', '11111111-1111-1111-1111-111111111111', '/pricing', '{}');
select public.track_marketing_event('downsell_shown', '11111111-1111-1111-1111-111111111111', '/pricing',
  jsonb_build_object('trigger', repeat('x', 500), 'email', 'a@b.fr', 'n', 3, 'ok', true, 'objet', '{"a":1}'::jsonb, repeat('k', 40), 'trop long'));
select pg_temp.assert_fails('select * from public.marketing_events', 'Clé publique : lecture de la table refusée');
select pg_temp.assert_fails('select * from public.marketing_funnel_daily', 'Clé publique : lecture de la vue refusée');
select pg_temp.assert_fails($q$insert into public.marketing_events (event, session_id) values ('pricing_view', gen_random_uuid())$q$, 'Clé publique : écriture directe refusée');

reset role;
select pg_temp.assert((select count(*) from public.marketing_events) = 3, 'Événements connus enregistrés, événement inconnu ignoré (3)');
select pg_temp.assert((select props ->> 'plan' from public.marketing_events where event = 'plan_click') = 'pro', 'Propriétés gardées (plan = pro)');
select pg_temp.assert((select char_length(props ->> 'trigger') from public.marketing_events where event = 'downsell_shown') = 60, 'Texte tronqué à 60 caractères');
select pg_temp.assert((select not (props ? 'objet') and not (props ? repeat('k', 40)) from public.marketing_events where event = 'downsell_shown'), 'Objets et clés trop longues retirés');
select pg_temp.assert((select (props ->> 'n')::int = 3 and (props ->> 'ok')::boolean from public.marketing_events where event = 'downsell_shown'), 'Nombres et booléens gardés');

-- Utilisateur connecté : même fonction, mêmes règles
set role authenticated;
select public.track_marketing_event('checkout_view', '22222222-2222-2222-2222-222222222222', '/checkout', '{"plan":"pack","source":"downsell"}');
reset role;
select pg_temp.assert((select count(*) from public.marketing_events where event = 'checkout_view') = 1, 'Utilisateur connecté : événement enregistré');

-- Anti-inondation : 120 événements par visite et par heure
set role anon;
select public.track_marketing_event('pricing_view', '33333333-3333-3333-3333-333333333333', '/pricing', '{}') from generate_series(1, 150);
reset role;
select pg_temp.assert((select count(*) from public.marketing_events where session_id = '33333333-3333-3333-3333-333333333333') = 120, 'Anti-inondation : 120 événements par visite et par heure');

-- Vue de lecture
select pg_temp.assert((select visites from public.marketing_funnel_daily where event = 'plan_click' and detail = 'pro') = 1, 'Vue : une visite a cliqué sur Pro');

delete from public.marketing_events;
