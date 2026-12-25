"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase/client";
import {
  HCSF, dpeOutlook, financingCheck, listingChecks, monthlyPayment, ownerMonthlyCost, renovationBudget,
  type ListingCheck, type RegisteredDpe,
} from "../../lib/buyerTools";
import type { LocalRules } from "../../lib/data/localRules";
import "./buyerTools.css";

const eur = (n: number) => `${Math.round(n).toLocaleString("fr-FR")}\u00a0€`;
const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
};

export type BuyerFacts = {
  price: number | null;
  surface: number | null;
  dpe: string | null;
  isHouse: boolean;
  propertyTaxAnnual: number | null;
  chargesAnnual: number | null;
  energyCostAnnual: number | null;
  borrowerInsuranceAnnual: number | null;
  agencyFees: number | null;
  address: string | null;
};

export type FinancingFacts = {
  loanPayment: number | null;
  totalCost: number;
  downPayment: number;
  ratePct: number;
  years: number;
  notaryAndGuarantee: number;
  monthlyRent: number;
  annualCharges: number;
};

// ---------------------------------------------------------------------------
// 2. « Ce bien est-il finançable pour moi ? » — gratuit, visible avant le paywall
// ---------------------------------------------------------------------------

const INCOME_KEY = "bricky_budget_v1";

export function FinancingCheckCard({ fin }: { fin: FinancingFacts }) {
  const [income, setIncome] = useState("");
  const [credits, setCredits] = useState("");
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(INCOME_KEY) || "null");
      if (saved?.income) setIncome(String(saved.income));
      if (saved?.credits) setCredits(String(saved.credits));
    } catch { /* rien */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(INCOME_KEY, JSON.stringify({ income: Number(income) || null, credits: Number(credits) || null })); } catch { /* rien */ }
  }, [income, credits]);

  const loanNeeded = Math.max(0, fin.totalCost - fin.downPayment);
  const res = useMemo(() => financingCheck({
    monthlyIncome: Number(income) || 0,
    otherCredits: Number(credits) || 0,
    loanNeeded,
    ratePct: fin.ratePct,
    years: fin.years,
    insuranceMonthly: 0,
    notaryAndGuarantee: fin.notaryAndGuarantee,
  }), [income, credits, loanNeeded, fin.ratePct, fin.years, fin.notaryAndGuarantee]);

  if (!(fin.totalCost > 0)) return null;
  const years = Math.min(fin.years || HCSF.maxYears, HCSF.maxYears);

  return (
    <div className="dashboard-section bt-card bt-finance" id="financable">
      <div className="bt-head">
        <h3>Ce bien est-il finançable pour vous&nbsp;?</h3>
        <small>Règles des banques (HCSF)&nbsp;: mensualités ≤ {HCSF.maxEffortPct}&nbsp;% des revenus, {HCSF.maxYears}&nbsp;ans maximum</small>
      </div>
      <div className="bt-inputs">
        <label>Revenus nets du foyer (€/mois)<input type="number" inputMode="numeric" min="0" placeholder="3500" value={income} onChange={(e) => setIncome(e.target.value)} /></label>
        <label>Autres crédits en cours (€/mois)<input type="number" inputMode="numeric" min="0" placeholder="0" value={credits} onChange={(e) => setCredits(e.target.value)} /></label>
      </div>
      {res ? (
        <div className={`bt-verdict bt-${res.status}`}>
          <b>{res.status === "ok" ? "Finançable" : res.status === "tight" ? "Finançable, mais à la limite" : "Au-delà des règles des banques"}</b>
          <span>Taux d&apos;endettement&nbsp;: <strong>{res.effort_pct.toLocaleString("fr-FR")}&nbsp;%</strong> pour un prêt de {eur(res.loan_needed)} sur {years}&nbsp;ans à {fin.ratePct.toLocaleString("fr-FR")}&nbsp;%.</span>
          {res.status === "over" ? (
            <span>Vous pouvez emprunter environ <strong>{eur(res.max_loan)}</strong> (mensualité max {eur(res.max_payment)}). Il manque environ <strong>{eur(res.gap)}</strong> d&apos;apport, ou un prix plus bas.</span>
          ) : (
            <span>Capacité maximale estimée&nbsp;: {eur(res.max_loan)}. Reste à vivre après crédits&nbsp;: {eur(res.remaining_monthly)}/mois.</span>
          )}
          <small>Les banques demandent souvent un apport couvrant au moins les frais de notaire et de garantie (ici ≈ {eur(res.min_down_payment)}). Assurance emprunteur non incluse. Estimation indicative, pas une offre de prêt.</small>
        </div>
      ) : <p className="bt-muted">Indiquez vos revenus pour savoir si une banque peut financer ce bien. Rien n&apos;est envoyé : le calcul se fait sur votre appareil.</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Coût mensuel réel
// ---------------------------------------------------------------------------

export function OwnerCostCard({ facts, fin, registeredEnergyCost }: { facts: BuyerFacts; fin: FinancingFacts; registeredEnergyCost: number | null }) {
  const energy = facts.energyCostAnnual ?? registeredEnergyCost;
  const cost = ownerMonthlyCost({
    loanPayment: fin.loanPayment,
    borrowerInsuranceAnnual: facts.borrowerInsuranceAnnual,
    propertyTaxAnnual: facts.propertyTaxAnnual,
    condoChargesAnnual: facts.chargesAnnual,
    energyCostAnnual: energy,
    energySource: facts.energyCostAnnual ? "listing" : registeredEnergyCost ? "dpe" : null,
    homeInsuranceAnnual: null,
    price: facts.price,
    isHouse: facts.isHouse,
  });
  if (!cost.known) return null;
  return (
    <div className="dashboard-section bt-card" id="cout-reel">
      <div className="bt-head">
        <h3>Ce que ce bien vous coûtera vraiment</h3>
        <small>Tout compris, par mois, en tant que propriétaire</small>
      </div>
      <p className="bt-total"><b>{eur(cost.total)}</b><span>/mois{cost.missing.length ? ` hors ${cost.missing.length} poste${cost.missing.length > 1 ? "s" : ""} à compléter` : ""}</span></p>
      <ul className="bt-lines">
        {cost.lines.map((l) => (
          <li key={l.key} className={l.monthly == null ? "is-missing" : ""}>
            <span>{l.label}{l.note ? <small>{l.note}</small> : null}</span>
            <b>{l.monthly != null ? eur(l.monthly) : "—"}</b>
          </li>
        ))}
      </ul>
      {fin.monthlyRent > 0 && <p className="bt-muted">Pour un investissement locatif, le loyer et le cash-flow sont détaillés plus bas.</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4 + 5. Contrôles de l'annonce et règles locales (+ alerte DPE)
// ---------------------------------------------------------------------------

type ChecksResponse = { commune: { insee: string; name: string | null }; rules: LocalRules; registered_dpe: RegisteredDpe | null; dpe_energy_cost_annual: number | null };

export function useListingChecks(address: string | null, surface: number | null, enabled: boolean) {
  const [data, setData] = useState<ChecksResponse | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "failed" | "success">("idle");
  useEffect(() => {
    if (!enabled || !address?.trim()) return;
    let cancelled = false;
    (async () => {
      setStatus("loading");
      try {
        const { data: s } = await supabase.auth.getSession();
        const token = s.session?.access_token;
        if (!token) throw new Error("session");
        const res = await fetch("/api/properties/checks", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ address, surface_m2: surface }) });
        const body = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok) { setStatus("failed"); return; }
        setData(body); setStatus("success");
      } catch { if (!cancelled) setStatus("failed"); }
    })();
    return () => { cancelled = true; };
  }, [address, surface, enabled]);
  return { data, status };
}

const LEVEL_ICON: Record<ListingCheck["level"], string> = { ok: "✓", warn: "!", bad: "!", info: "i" };

export function ListingChecksCard({ facts, checks, status, isInvestor }: { facts: BuyerFacts; checks: ChecksResponse | null; status: string; isInvestor: boolean }) {
  const list = listingChecks({
    listingDpe: facts.dpe,
    listingSurface: facts.surface,
    isApartment: !facts.isHouse,
    price: facts.price,
    agencyFees: facts.agencyFees,
    registered: checks?.registered_dpe ?? null,
  });
  const dpe = dpeOutlook(facts.dpe || checks?.registered_dpe?.dpe_class);
  const rules = checks?.rules;

  return (
    <div className="dashboard-section bt-card" id="controles">
      <div className="bt-head">
        <h3>Contrôles de l&apos;annonce</h3>
        <small>DPE vérifié dans la base officielle de l&apos;ADEME, surface, honoraires, règles de la commune</small>
      </div>
      {status === "loading" && <p className="bt-muted">Vérification du DPE et des règles de la commune…</p>}

      {dpe?.ban_year && (
        <div className={`bt-alert ${dpe.banned_now ? "bt-bad" : dpe.passoire ? "bt-warn" : "bt-info"}`}>
          <b>{dpe.banned_now ? `DPE ${dpe.dpe} : interdit à la location depuis ${dpe.ban_year}` : `DPE ${dpe.dpe} : interdit à la location à partir de ${dpe.ban_year}`}</b>
          <span>{dpe.banned_now ? "Impossible de signer un nouveau bail (ou de le renouveler) sans travaux pour gagner au moins une classe." : `Dans ${dpe.years_left} an${(dpe.years_left ?? 0) > 1 ? "s" : ""}, il faudra des travaux pour louer ce logement.`} {isInvestor ? "À intégrer dans votre budget et votre prix d'offre." : "Cela pèse aussi sur le prix de revente."}</span>
        </div>
      )}

      <ul className="bt-checks">
        {list.map((c) => (
          <li key={c.key} className={`bt-${c.level}`}>
            <i aria-hidden="true">{LEVEL_ICON[c.level]}</i>
            <div><b>{c.title}</b><span>{c.detail}</span></div>
          </li>
        ))}
      </ul>

      {rules && (
        <div className="bt-rules">
          <h4>Règles du logement à {checks?.commune.name ?? "cette adresse"}</h4>
          <ul>
            <li><b>Zone {rules.zone_abc.zone}</b><span>{rules.zone_abc.zone === "C" ? "Marché détendu." : rules.zone_abc.zone === "Abis" || rules.zone_abc.zone === "A" ? "Marché très tendu." : "Marché tendu."} Ce zonage fixe les plafonds du prêt à taux zéro et des dispositifs fiscaux de location.</span></li>
            <li><b>{rules.zone_tendue.tendue ? "Zone tendue (location)" : "Hors zone tendue"}</b><span>{rules.zone_tendue.tendue ? "Entre deux locataires, la hausse du loyer est en principe plafonnée (décret renouvelé chaque année), le préavis du locataire est d'un mois, et la taxe sur les logements vacants s'applique." : "Pas de plafonnement du loyer à la relocation lié à la zone tendue."}</span></li>
            <li><b>{rules.rent_control.applies ? "Loyers encadrés" : "Pas d'encadrement des loyers"}</b><span>{rules.rent_control.applies
              ? <>Le loyer d&apos;un nouveau bail ne peut pas dépasser le loyer de référence majoré fixé par la préfecture ({rules.rent_control.territory}).{rules.rent_control.valid_until ? <> Dernier arrêté connu valable jusqu&apos;au {fmtDate(rules.rent_control.valid_until)} : vérifiez qu&apos;il a été reconduit.</> : null}{rules.rent_control.note ? <> {rules.rent_control.note}</> : null}{isInvestor ? <> Vérifiez que le loyer prévu dans votre calcul respecte ce plafond.</> : null}</>
              : "Le loyer est libre à la signature du bail (hors plafonnement en zone tendue)."}</span></li>
          </ul>
          <p className="bt-muted">Sources&nbsp;: listes officielles du zonage ABC (juin 2026) et du simulateur des zones tendues de service-public.fr ; liste des communes à encadrement des loyers (data.gouv.fr, vérifiée en octobre 2026).</p>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Budget travaux DPE (Pro)
// ---------------------------------------------------------------------------

export function DpeWorksCard({ facts, fin }: { facts: BuyerFacts; fin: FinancingFacts }) {
  const budget = renovationBudget(facts.dpe, facts.surface);
  const dpe = dpeOutlook(facts.dpe);
  if (!budget || !dpe) return null;
  const extraPayment = monthlyPayment(budget.mid, fin.ratePct, fin.years || 20);
  const baseCashflow = fin.monthlyRent > 0 ? fin.monthlyRent - fin.annualCharges / 12 - (fin.loanPayment ?? 0) : null;
  return (
    <div className="dashboard-section bt-card" id="travaux-dpe">
      <div className="bt-head">
        <h3>Budget pour sortir du DPE {dpe.dpe}</h3>
        <small>Ordre de grandeur pour une rénovation énergétique, pas un devis</small>
      </div>
      <p className="bt-total"><b>{eur(budget.low)} – {eur(budget.high)}</b><span>pour {facts.surface?.toLocaleString("fr-FR")}&nbsp;m²</span></p>
      <ul className="bt-lines">
        <li><span>Si financé dans le prêt (milieu de fourchette, {eur(budget.mid)})<small>sur {fin.years || 20} ans à {fin.ratePct.toLocaleString("fr-FR")}&nbsp;%</small></span><b>+{eur(extraPayment)}/mois</b></li>
        {baseCashflow != null && <li><span>Cash-flow mensuel après travaux financés<small>avant : {eur(baseCashflow)}</small></span><b>{eur(baseCashflow - extraPayment)}</b></li>}
        <li><span>Pris en compte dans le prix à proposer<small>quand aucun budget travaux n&apos;est renseigné</small></span><b>{eur(budget.mid)}</b></li>
      </ul>
      <p className="bt-muted">Fourchette publiée&nbsp;: environ 300&nbsp;€/m² en moyenne (observatoire de la rénovation, DREAL Grand Est, 2025) à 742&nbsp;€/m² pour un appartement parisien (Ithaque, 2025). Des aides (MaPrimeRénov&apos;, éco-prêt à taux zéro) peuvent réduire la facture selon vos revenus. Faites chiffrer par un professionnel RGE.</p>
    </div>
  );
}
