"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase/client";
import type { CrimeData, FibreData, IncomeData, MacroData, NoiseData, PermitsData, PopulationData, PropertyTaxData, VacancyData } from "../../lib/data/quartier";
import "./quartierPanel.css";

type QuartierResult = {
  commune: { insee: string; name: string | null; postal_code: string | null };
  crime: CrimeData | null;
  population: PopulationData | null;
  income: IncomeData | null;
  vacancy: VacancyData | null;
  property_tax: PropertyTaxData | null;
  permits: PermitsData | null;
  fibre: FibreData | null;
  noise: NoiseData | null;
  macro: MacroData | null;
};

const fr = (n: number, digits = 0) => n.toLocaleString("fr-FR", { maximumFractionDigits: digits, minimumFractionDigits: digits });
const euros = (n: number) => `${fr(Math.round(n))}\u00a0€`;
const pct = (n: number, digits = 1) => `${fr(n, digits)}\u00a0%`;
const signed = (n: number, digits = 1) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${fr(Math.abs(n), digits)}\u00a0%`;
const monthLabel = (period: string) => {
  const [y, m] = period.split("-").map(Number);
  if (!y || !m) return period;
  return new Date(y, m - 1, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
};
const dateLabel = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("fr-FR", { month: "short", year: "numeric" });
};

/** Écart à la moyenne France : « au-dessus », « proche », « en dessous » (±15 %). */
function compare(value: number, ref: number): { label: string; tone: "bad" | "even" | "good" } {
  const ratio = value / ref;
  if (ratio > 1.15) return { label: `${fr(ratio, 1)}× la moyenne`, tone: "bad" };
  if (ratio < 0.85) return { label: "sous la moyenne", tone: "good" };
  return { label: "proche de la moyenne", tone: "even" };
}

export function QuartierPanel({ address, declaredTax, loanRate }: { address?: string; declaredTax?: number | null; loanRate?: number | null }) {
  const [result, setResult] = useState<QuartierResult | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "failed" | "success">("idle");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!address || !address.trim()) return;
    let cancelled = false;
    (async () => {
      setStatus("loading");
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) throw new Error("Session expirée.");
        const response = await fetch("/api/quartier", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ address }),
        });
        const body = await response.json().catch(() => null);
        if (cancelled) return;
        if (!response.ok) { setStatus("failed"); setNote(body?.error || body?.message || "Données du quartier indisponibles pour cette adresse."); return; }
        setResult(body); setStatus("success");
      } catch (err) {
        if (!cancelled) { setStatus("failed"); setNote(err instanceof Error ? err.message : "Données du quartier indisponibles."); }
      }
    })();
    return () => { cancelled = true; };
  }, [address]);

  if (!address) return null;
  const r = result;
  const place = r?.commune.name ? `${r.commune.name}${r.commune.postal_code ? ` (${r.commune.postal_code})` : ""}` : null;

  return (
    <div className="dashboard-section cadastral-card qz-panel" id="quartier">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Pro · Données publiques</span>
          <h3>Le quartier en données</h3>
          <small>{place ? `${place} · ` : ""}sécurité, habitants, fiscalité, projets, bruit, internet</small>
        </div>
        {status === "success" && <span className="market-badge">Sources officielles</span>}
      </div>

      {status === "loading" && <div className="extract-note">Bricky interroge les bases publiques (Intérieur, Insee, DGFiP, Sitadel, DGAC, ARCEP, Banque de France)…</div>}
      {status === "failed" && <div className="error-box">{note}</div>}

      {r && (
        <div className="qz-grid">
          {/* Sécurité */}
          <section className="qz-block qz-wide">
            <h4>Sécurité</h4>
            {r.crime ? (
              <>
                <ul className="qz-rows">
                  {r.crime.items.map((it) => {
                    const cmp = it.rate != null && it.france_rate ? compare(it.rate, it.france_rate) : null;
                    const trend = it.rate != null && it.rate_before != null && it.rate_before > 0 ? ((it.rate - it.rate_before) / it.rate_before) * 100 : null;
                    return (
                      <li key={it.label}>
                        <span className="qz-label">{it.label}</span>
                        {it.diffused && it.rate != null ? (
                          <span className="qz-value">
                            <b>{fr(it.rate, 1)}&nbsp;‰</b>
                            {it.france_rate != null && <small>France {fr(it.france_rate, 1)}&nbsp;‰</small>}
                            {cmp && <em className={`qz-tag qz-${cmp.tone}`}>{cmp.label}</em>}
                            {trend != null && Math.abs(trend) >= 5 && <em className={`qz-tag ${trend > 0 ? "qz-bad" : "qz-good"}`}>{signed(trend, 0)} vs {it.year_before}</em>}
                          </span>
                        ) : (
                          <span className="qz-value qz-muted">Non diffusé (trop peu de faits)</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <p className="qz-note">Faits enregistrés par la police et la gendarmerie en {r.crime.year}, pour 1&nbsp;000 habitants (pour 1&nbsp;000 logements pour les cambriolages). Les villes-centres attirent des faits commis par des non-résidents : à lire comme un ordre de grandeur. Source : SSMSI, ministère de l&apos;Intérieur.</p>
              </>
            ) : <p className="qz-muted">Pas de données de délinquance pour cette commune.</p>}
          </section>

          {/* Habitants */}
          <section className="qz-block">
            <h4>Habitants</h4>
            {r.population ? (
              <p className="qz-big"><b>{fr(r.population.population)}</b> habitants <small>({r.population.year})</small></p>
            ) : <p className="qz-muted">Population non disponible.</p>}
            {r.population?.change_pct != null && (
              <p className="qz-line"><em className={`qz-tag ${r.population.change_pct > 0.5 ? "qz-good" : r.population.change_pct < -0.5 ? "qz-bad" : "qz-even"}`}>{signed(r.population.change_pct)}</em> depuis {r.population.year_before}</p>
            )}
            {r.income ? (
              <p className="qz-line">Niveau de vie médian&nbsp;: <b>{euros(r.income.median)}</b>/an par personne{r.income.france_median ? <> · France {euros(r.income.france_median)}</> : null}{r.income.scope === "ville" ? <small> (ville entière)</small> : null}</p>
            ) : <p className="qz-line qz-muted">Niveau de vie non diffusé (petite commune).</p>}
            <p className="qz-note">Insee (recensement, Filosofi {r.income?.year ?? 2023}).</p>
          </section>

          {/* Logements vacants */}
          <section className="qz-block">
            <h4>Logements vacants</h4>
            {r.vacancy ? (
              <>
                <p className="qz-big">{r.vacancy.pct != null ? <b>{pct(r.vacancy.pct)}</b> : <b>{fr(r.vacancy.vacant)}</b>} <small>du parc privé</small></p>
                <p className="qz-line">{fr(r.vacancy.vacant)} logements vides{r.vacancy.vacant_long != null ? <>, dont {fr(r.vacancy.vacant_long)} depuis plus de 2&nbsp;ans</> : null}.</p>
                <p className="qz-note">Beaucoup de vacance longue peut signaler un marché locatif peu tendu. Source : LOVAC (Cerema).</p>
              </>
            ) : <p className="qz-muted">Non diffusé pour cette commune (secret statistique).</p>}
          </section>

          {/* Taxe foncière */}
          <section className="qz-block">
            <h4>Taxe foncière</h4>
            {r.property_tax ? (
              <>
                {r.property_tax.average_per_notice != null && <p className="qz-big"><b>{euros(r.property_tax.average_per_notice)}</b> <small>en moyenne par avis ({r.property_tax.average_year})</small></p>}
                {declaredTax != null && declaredTax > 0 && r.property_tax.average_per_notice != null && (
                  <p className="qz-line">Ce bien&nbsp;: <b>{euros(declaredTax)}</b> <em className={`qz-tag ${declaredTax > r.property_tax.average_per_notice * 1.15 ? "qz-bad" : declaredTax < r.property_tax.average_per_notice * 0.85 ? "qz-good" : "qz-even"}`}>{signed(((declaredTax - r.property_tax.average_per_notice) / r.property_tax.average_per_notice) * 100, 0)} vs moyenne</em></p>
                )}
                {r.property_tax.tfb_rate != null && <p className="qz-line">Taux voté {r.property_tax.year}&nbsp;: <b>{pct(r.property_tax.tfb_rate, 2)}</b>{r.property_tax.teom_rate ? <> + ordures ménagères {pct(r.property_tax.teom_rate, 2)}</> : null}</p>}
                <p className="qz-note">Repère communal (tous types de biens confondus), pas le montant exact de ce bien : il dépend de sa valeur locative, connue seulement du propriétaire. Source : DGFiP.</p>
              </>
            ) : <p className="qz-muted">Taux non disponibles pour cette commune.</p>}
          </section>

          {/* Bruit */}
          <section className="qz-block">
            <h4>Bruit</h4>
            {r.noise ? (
              <>
                {r.noise.airport ? (
                  <p className="qz-line"><em className="qz-tag qz-bad">Zone {r.noise.airport.zone}</em> du plan d&apos;exposition au bruit de l&apos;aéroport {r.noise.airport.airport}{r.noise.airport_aid_zone ? <> · aide à l&apos;insonorisation possible (plan de gêne sonore, zone {r.noise.airport_aid_zone.zone})</> : null}</p>
                ) : <p className="qz-line"><em className="qz-tag qz-good">Hors zone</em> de bruit d&apos;aéroport</p>}
                {r.noise.roads.length > 0 ? (
                  <p className="qz-line">Secteur affecté par le bruit d&apos;une voie (PLU)&nbsp;: {r.noise.roads.slice(0, 2).join(" · ")}</p>
                ) : <p className="qz-line qz-muted">Aucune voie classée bruyante trouvée dans le PLU numérisé à cette adresse (pas renseigné partout).</p>}
                <p className="qz-note">Sources : DGAC, Géoportail de l&apos;urbanisme.</p>
              </>
            ) : <p className="qz-muted">Données de bruit indisponibles.</p>}
          </section>

          {/* Internet */}
          <section className="qz-block">
            <h4>Fibre</h4>
            {r.fibre ? (
              <>
                <p className="qz-big"><b>{pct(r.fibre.pct)}</b> <small>des locaux raccordables</small></p>
                {r.fibre.end_of_rollout && <p className="qz-line">Fin du déploiement&nbsp;: {r.fibre.end_of_rollout.replace("Deployée", "déployée")}</p>}
                <p className="qz-note">Au niveau de la commune, fin 2025. Vérifiez l&apos;adresse exacte sur le site de votre opérateur. Source : ARCEP.</p>
              </>
            ) : <p className="qz-muted">Données fibre indisponibles.</p>}
          </section>

          {/* Contexte économique */}
          <section className="qz-block qz-macro">
            <h4>Contexte économique <small>indicatif, hors score</small></h4>
            {r.macro && (r.macro.mortgage_rate || r.macro.inflation) ? (
              <div className="qz-macro-row">
                {r.macro.mortgage_rate && (
                  <div>
                    <span>Taux moyen des crédits immobiliers</span>
                    <b>{pct(r.macro.mortgage_rate.value, 2)}</b>
                    <small>{monthLabel(r.macro.mortgage_rate.period)}{r.macro.mortgage_rate.previous != null ? ` · ${pct(r.macro.mortgage_rate.previous, 2)} le mois d'avant` : ""}</small>
                    {loanRate != null && loanRate > 0 && <small>Taux retenu dans cette analyse&nbsp;: {pct(loanRate, 2)}</small>}
                  </div>
                )}
                {r.macro.inflation && (
                  <div>
                    <span>Inflation sur un an (indice harmonisé)</span>
                    <b>{pct(r.macro.inflation.value)}</b>
                    <small>{monthLabel(r.macro.inflation.period)}{r.macro.inflation.previous != null ? ` · ${pct(r.macro.inflation.previous)} le mois d'avant` : ""}</small>
                  </div>
                )}
              </div>
            ) : <p className="qz-muted">Indicateurs indisponibles pour le moment.</p>}
            <p className="qz-note">Source : Banque de France (Webstat).</p>
          </section>
          {/* Projets autour */}
          <section className="qz-block qz-wide">
            <h4>Projets autour</h4>
            {r.permits ? (
              <>
                <p className="qz-line"><b>{fr(r.permits.permits)}</b> autorisation{r.permits.permits > 1 ? "s" : ""} créant <b>{fr(r.permits.dwellings)}</b> logement{r.permits.dwellings > 1 ? "s" : ""} dans le {r.permits.postal_code} depuis {dateLabel(r.permits.since)}.</p>
                {r.permits.biggest.length > 0 && (
                  <ul className="qz-rows">
                    {r.permits.biggest.map((p, i) => (
                      <li key={i}>
                        <span className="qz-label">{p.address || "Adresse non précisée"}</span>
                        <span className="qz-value"><b>{fr(p.dwellings)} logements</b>{p.floors ? <small>R+{p.floors}</small> : null}<small>autorisé {dateLabel(p.date)}</small>{p.started && <em className="qz-tag qz-even">chantier commencé</em>}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="qz-note">Un grand programme neuf à côté peut apporter de l&apos;offre (concurrence locative) et des travaux pendant 1 à 2&nbsp;ans. Source : Sitadel (SDES).</p>
              </>
            ) : <p className="qz-muted">Permis de construire indisponibles pour ce secteur.</p>}
          </section>

                  </div>
      )}
    </div>
  );
}
