-- Tests de la migration « mesure du temps des analyses » (événement analysis_timing).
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

set role authenticated;
select public.track_marketing_event('analysis_timing', '33333333-3333-3333-3333-333333333333', '/analyze',
  '{"total_ms":12000,"server_ms":11000,"geocode_ms":300,"ingest_ms":900,"dvf_ms":4000,"rent_ms":500,"distances_ms":5000}');
select public.track_marketing_event('analysis_timing', '33333333-3333-3333-3333-333333333333', '/analyze', '{"total_ms":20000}');
select public.track_marketing_event('analysis_timing', '33333333-3333-3333-3333-333333333333', '/analyze', '{"total_ms":45000}');
select public.track_marketing_event('analysis_timing', '33333333-3333-3333-3333-333333333333', '/analyze', '{"total_ms":"pas un nombre"}');
select public.track_marketing_event('pricing_view', '33333333-3333-3333-3333-333333333333', '/pricing', '{}');
select pg_temp.assert_fails('select * from public.analysis_timing_daily', 'Utilisateur : lecture de la vue des temps refusée');
reset role;
set role anon;
select pg_temp.assert_fails('select * from public.analysis_timing_daily', 'Clé publique : lecture de la vue des temps refusée');
reset role;

select pg_temp.assert((select count(*) from public.marketing_events where event = 'analysis_timing') = 4, 'Événement analysis_timing accepté (4)');
select pg_temp.assert((select count(*) from public.marketing_events where event = 'pricing_view') = 1, 'Anciens événements toujours acceptés');
select pg_temp.assert((select analyses from public.analysis_timing_daily) = 3, 'Vue : 3 analyses mesurées (valeur non numérique ignorée)');
select pg_temp.assert((select mediane_s from public.analysis_timing_daily) = 20.0, 'Vue : médiane 20 s');
select pg_temp.assert((select max_s from public.analysis_timing_daily) = 45.0, 'Vue : maximum 45 s');
select pg_temp.assert((select pct_sous_30s from public.analysis_timing_daily) = 67, 'Vue : 67 % sous 30 s');

delete from public.marketing_events;
