# Supabase : migrations versionnées

Les migrations précédentes ont été appliquées directement sur le projet (elles ne sont pas dans ce dossier).
À partir de maintenant, chaque changement de schéma est versionné ici.

## 20261123120000_tarifs_leurre_essentiel

Ce que fait la migration :

- **Nouveaux droits par plan** : `can_suggest_offer`, `can_read_copro_minutes`, `can_upload_multi_documents`, `can_use_visit_mode`, `can_download_full_pdf`.
- **Nouvelles colonnes** :
  - `is_public` : `false` pour un plan historique, caché de la page Tarifs.
  - `stripe_price_id_monthly` et `stripe_price_id_yearly` : les IDs des **nouveaux** prix Stripe.
- **Essentiel** : 29 €/mois et 290 €/an, avec 5 analyses. Les fonctions Pro sont retirées.
- **Maintien de l'ancien prix** : le plan caché `essentiel_legacy` reste à 19 € avec les fonctions actuelles. Les abonnés Essentiel existants y sont basculés.
- **Contrôles côté serveur** :
  - `has_plan_feature()`.
  - La RLS du mode visite (table `visit_reports` et stockage `visit-photos`).
  - Les RPC `check_alert_matches`, `enable_analysis_share` et `get_property_comparison`, cette dernière étant nouvelle.

## 20261123130000_equipe_agence_herite_plan

Cette migration s'applique **après** la précédente. Elle fait profiter les membres d'une équipe du plan de l'agence :

- **Héritage du plan** : un membre **actif** d'une équipe dont le titulaire a un plan multi-utilisateurs (Agence ou compte fondateur) reçoit tous les droits de ce plan.
- **Quota partagé** : les 150 analyses sur 30 jours glissants comptent pour toute l'équipe, titulaire compris.
- **Marque blanche** : les PDF des membres portent la marque de l'agence, via la nouvelle RPC `get_my_branding()`.
- **Export API** : il est ouvert aux membres, et au compte fondateur, qui était refusé jusqu'ici. Chacun n'exporte que ses propres données.
- **Réservé au titulaire** : inviter, retirer des membres et modifier la marque restent réservés au titulaire du compte.
- **Fin d'abonnement** : si l'agence repasse sur un plan sans multi-utilisateurs, ses membres reprennent automatiquement leur propre plan.

## 20261124100000_quota_analyse_location

Cette migration s'applique **après** les deux précédentes. Désormais, l'analyse location compte comme une analyse :

- **Journal** : chaque analyse location est enregistrée dans la nouvelle table `rental_analyses`.
- **Quota commun** : achat et location partagent le même quota. Découverte a 1 analyse à vie, Essentiel 5, Pro 25, Agence 150 sur 30 jours glissants, partagés par l'équipe.
- **Vérification atomique** : la RPC `consume_rental_analysis()` vérifie le quota et enregistre l'analyse en une seule transaction. Deux clics simultanés ne dépassent pas le quota.
- **Ordre de déploiement** : si le code part avant cette migration, l'analyse location continue de fonctionner sans quota, comme avant.

## 20261203100000_mesure_conversions

Mesure **anonyme** du parcours d'achat : page Tarifs vue, clic sur un forfait ou sur le pack, offre de repli montrée / refusée, page de paiement ouverte, verrou de l'analyse gratuite montré / cliqué.

- **Anonyme** : ni compte, ni e-mail, ni adresse IP ; un identifiant de visite tiré au hasard, gardé le temps de l'onglet (pas de cookie). Rien n'est envoyé si le navigateur demande « Do Not Track » ou « Global Privacy Control ».
- **Table** `marketing_events`, écrite uniquement par la fonction `track_marketing_event` (événements connus seulement, textes tronqués, 120 événements par visite et par heure au plus). Illisible avec la clé publique.
- **Code** : `lib/track.ts` (`track("plan_click", { plan: "pro" })`). Avant la migration, les envois échouent sans rien gêner.
- **Lire les chiffres** (SQL Editor) :
  ```sql
  -- les 7 derniers jours
  select * from marketing_funnel_daily where jour >= current_date - 7 order by jour desc, event, detail;

  -- entonnoir des 30 derniers jours, en visites
  select event, detail, sum(visites) as visites
  from marketing_funnel_daily where jour >= current_date - 30
  group by 1, 2 order by visites desc;
  ```

## 20261209100000_photos_biens

Photos des biens dans « Mes biens » :

- **Stockage privé `property-photos`** : une photo par bien, rangée `<user>/<bien>.jpg`, 5 Mo maximum (JPEG, PNG ou WebP).
- **Accès** : chaque client ne voit et ne supprime que ses photos, et n'envoie une photo que pour un bien qui lui appartient.
- **Tous les plans** y ont accès.
- **Avant la migration** : les cartes s'affichent avec l'illustration du bien, et l'envoi d'une photo affiche un message d'attente.

## 20261225100000_mesure_temps_analyse

Mesure du temps réel des analyses achat, pour vérifier la promesse « en 30 s » de l'accueil :

- **Événement** : la liste des événements acceptés par `track_marketing_event` gagne `analysis_timing`. Ses propriétés : `total_ms` (du clic à la réponse, vu par l'utilisateur), `server_ms`, et la durée de chaque étape (`geocode_ms`, `ingest_ms`, `dvf_ms`, `rent_ms`, `distances_ms`). Il est anonyme, comme les autres.
- **Lecture** : la vue `analysis_timing_daily` donne, par jour, le nombre d'analyses, la médiane, le 90e centile, le maximum, la part sous 30 s et les étapes les plus lentes.
  ```sql
  select * from analysis_timing_daily order by jour desc limit 14;
  ```
- **Avant la migration** : le site envoie déjà l'événement, mais il est ignoré sans erreur.
- **Journaux Vercel** : chaque analyse écrit aussi une ligne `[analyse-temps]`, avec les mêmes durées.

### Tester sans toucher à la production

```bash
supabase/tests/local/run.sh
```

Ce script fait cinq choses :

1. Il monte une base Postgres locale jetable, qui reproduit les objets de production concernés (`tests/local/00_baseline_prod.sql`).
2. Il applique les migrations, puis lance 28 vérifications sur la grille (`tests/local/10_tests.sql`).
3. Il lance 17 vérifications sur les équipes Agence (`tests/local/20_tests_equipe.sql`), 13 sur le quota location (`tests/local/30_tests_location.sql`), puis 11 sur la mesure des conversions (`tests/local/40_tests_mesure.sql`).
4. Il rejoue les trois migrations pour vérifier qu'elles s'appliquent deux fois sans effet de bord, puis relance les vérifications.
5. Il teste les trois retours arrière (`rollback/…_down.sql`).

### Mise en production (à faire par toi, dans cet ordre)

1. Applique les migrations dans l'ordre de leur nom : SQL Editor de Supabase, `supabase db push` ou `apply_migration`.
2. Vérifie le résultat avec ces requêtes :
   ```sql
   select plan_code, price_monthly_cents, is_public from subscription_plans order by sort_order;
   select plan_code, count(*) from user_subscriptions group by 1;
   ```
3. Déploie ensuite le code. La page Tarifs fonctionne aussi avant la migration, mais elle afficherait encore 19 €.

### Stripe (quand il sera branché)

- **Ne jamais modifier un prix existant.** Crée de nouveaux prix (29 €/mois et 290 €/an pour Essentiel) et renseigne leurs IDs dans `subscription_plans.stripe_price_id_*`.
- **Le webhook doit reconnaître les anciens prix** : un abonnement à un ancien prix Essentiel (19 €) va sur `essentiel_legacy`, jamais sur `essentiel`.
