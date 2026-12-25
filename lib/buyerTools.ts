// Outils d'aide à l'achat, calculs purs (aucun appel réseau, aucune IA) :
// - coût mensuel réel « tout compris » d'un bien ;
// - « ce bien est-il finançable pour moi ? » selon les règles du HCSF ;
// - calendrier DPE (interdictions de louer) et budget de rénovation indicatif ;
// - contrôles de cohérence de l'annonce (DPE, surface, honoraires).
// Chaque hypothèse est affichée telle quelle à l'utilisateur, jamais présentée comme un fait.

const round = (n: number) => Math.round(n);

// ---------------------------------------------------------------------------
// Mensualité d'un prêt
// ---------------------------------------------------------------------------

export function monthlyPayment(principal: number, ratePct: number, years: number): number {
  if (principal <= 0 || years <= 0) return 0;
  const r = ratePct / 100 / 12;
  const n = years * 12;
  return r > 0 ? (principal * r) / (1 - Math.pow(1 + r, -n)) : principal / n;
}

/** Capital empruntable pour une mensualité donnée. */
export function principalFor(payment: number, ratePct: number, years: number): number {
  if (payment <= 0 || years <= 0) return 0;
  const r = ratePct / 100 / 12;
  const n = years * 12;
  return r > 0 ? (payment * (1 - Math.pow(1 + r, -n))) / r : payment * n;
}

// ---------------------------------------------------------------------------
// 1. Coût mensuel réel
// ---------------------------------------------------------------------------

export type CostLine = { key: string; label: string; monthly: number | null; note?: string; estimate?: boolean };
export type OwnerCost = { lines: CostLine[]; total: number; known: number; missing: string[] };

/** Provision d'entretien (hypothèse affichée) : 1 % du prix par an pour une maison, 0,5 % pour un appartement (une partie est déjà dans les charges). */
export const MAINTENANCE_PCT = { house: 1, apartment: 0.5 };

export function ownerMonthlyCost(input: {
  loanPayment: number | null;
  borrowerInsuranceAnnual: number | null;
  propertyTaxAnnual: number | null;
  condoChargesAnnual: number | null;
  energyCostAnnual: number | null;
  energySource: "listing" | "dpe" | null;
  homeInsuranceAnnual: number | null;
  price: number | null;
  isHouse: boolean;
}): OwnerCost {
  const m = (annual: number | null) => (annual != null && annual > 0 ? annual / 12 : null);
  const maintenancePct = input.isHouse ? MAINTENANCE_PCT.house : MAINTENANCE_PCT.apartment;
  const lines: CostLine[] = [
    { key: "loan", label: "Mensualité du prêt", monthly: input.loanPayment != null && input.loanPayment > 0 ? input.loanPayment : null },
    { key: "insurance", label: "Assurance emprunteur", monthly: m(input.borrowerInsuranceAnnual), note: input.borrowerInsuranceAnnual ? undefined : "à demander à votre banque ou courtier" },
    { key: "tax", label: "Taxe foncière", monthly: m(input.propertyTaxAnnual), note: input.propertyTaxAnnual ? undefined : "à demander au vendeur (avis de taxe foncière)" },
    { key: "charges", label: input.isHouse ? "Charges (lotissement, entretien commun)" : "Charges de copropriété", monthly: m(input.condoChargesAnnual), note: input.condoChargesAnnual ? undefined : input.isHouse ? "souvent nulles pour une maison" : "à demander (relevé de charges annuel)" },
    { key: "energy", label: "Énergie (chauffage, eau chaude…)", monthly: m(input.energyCostAnnual), note: input.energyCostAnnual ? (input.energySource === "dpe" ? "estimation du DPE enregistré" : "estimation indiquée dans l'annonce") : "doit figurer dans l'annonce depuis 2023 : demandez-la" },
    { key: "home_insurance", label: "Assurance habitation", monthly: m(input.homeInsuranceAnnual), note: input.homeInsuranceAnnual ? undefined : "à ajouter selon votre devis" },
    {
      key: "maintenance",
      label: "Provision d'entretien",
      monthly: input.price && input.price > 0 ? (input.price * maintenancePct) / 100 / 12 : null,
      note: `hypothèse : ${String(maintenancePct).replace(".", ",")} % du prix par an${input.isHouse ? "" : " (une partie est déjà dans les charges)"}`,
      estimate: true,
    },
  ];
  const known = lines.filter((l) => l.monthly != null);
  return {
    lines,
    total: round(known.reduce((s, l) => s + (l.monthly ?? 0), 0)),
    known: known.length,
    missing: lines.filter((l) => l.monthly == null).map((l) => l.label),
  };
}

// ---------------------------------------------------------------------------
// 2. Finançable ? Règles du Haut Conseil de stabilité financière (HCSF)
// ---------------------------------------------------------------------------

/** Taux d'effort maximal (assurance comprise) et durée maximale du HCSF. */
export const HCSF = { maxEffortPct: 35, maxYears: 25 };

export type FinancingCheck = {
  effort_pct: number;
  status: "ok" | "tight" | "over";
  max_payment: number;
  max_loan: number;
  loan_needed: number;
  gap: number; // apport supplémentaire nécessaire pour rester sous 35 % (0 si OK)
  remaining_monthly: number; // reste à vivre après crédits
  min_down_payment: number; // frais de notaire + garantie, que les banques demandent souvent de couvrir
};

export function financingCheck(input: {
  monthlyIncome: number;
  otherCredits: number;
  loanNeeded: number;
  ratePct: number;
  years: number;
  insuranceMonthly: number;
  notaryAndGuarantee: number;
}): FinancingCheck | null {
  if (!(input.monthlyIncome > 0) || !(input.loanNeeded >= 0)) return null;
  const years = Math.min(input.years || HCSF.maxYears, HCSF.maxYears);
  const payment = monthlyPayment(input.loanNeeded, input.ratePct, years) + input.insuranceMonthly;
  const effort = ((payment + input.otherCredits) / input.monthlyIncome) * 100;
  const maxPayment = Math.max(0, (input.monthlyIncome * HCSF.maxEffortPct) / 100 - input.otherCredits - input.insuranceMonthly);
  const maxLoan = principalFor(maxPayment, input.ratePct, years);
  return {
    effort_pct: Math.round(effort * 10) / 10,
    status: effort <= 33 ? "ok" : effort <= HCSF.maxEffortPct ? "tight" : "over",
    max_payment: round(maxPayment),
    max_loan: Math.floor(maxLoan / 1000) * 1000,
    loan_needed: round(input.loanNeeded),
    gap: Math.ceil(Math.max(0, input.loanNeeded - maxLoan) / 100) * 100,
    remaining_monthly: round(input.monthlyIncome - payment - input.otherCredits),
    min_down_payment: round(input.notaryAndGuarantee),
  };
}

// ---------------------------------------------------------------------------
// 3. DPE : interdictions de louer (loi Climat et Résilience) et budget de rénovation
// ---------------------------------------------------------------------------

/** Logements interdits à la location (nouveaux baux, renouvellements) en France métropolitaine. */
export const DPE_RENTAL_BAN: Record<string, number> = { G: 2025, F: 2028, E: 2034 };

export type DpeOutlook = { dpe: string; ban_year: number | null; banned_now: boolean; years_left: number | null; passoire: boolean };

export function dpeOutlook(dpe: string | null | undefined, now = new Date()): DpeOutlook | null {
  const c = (dpe ?? "").trim().toUpperCase();
  if (!/^[A-G]$/.test(c)) return null;
  const year = DPE_RENTAL_BAN[c] ?? null;
  const banned = year != null && now.getFullYear() >= year;
  return { dpe: c, ban_year: year, banned_now: banned, years_left: year != null && !banned ? year - now.getFullYear() : null, passoire: c === "F" || c === "G" };
}

/**
 * Budget indicatif pour sortir un logement du statut de passoire (F/G), en €/m².
 * Fourchette publiée : environ 300 €/m² en moyenne (observatoire de la rénovation, DREAL Grand Est, 2025)
 * à 742 €/m² pour un appartement parisien (Ithaque, 2025). C'est un ordre de grandeur, pas un devis.
 */
export const PASSOIRE_RENO_M2 = { low: 300, high: 742 };

export function renovationBudget(dpe: string | null | undefined, surfaceM2: number | null): { low: number; high: number; mid: number } | null {
  const o = dpeOutlook(dpe);
  if (!o?.passoire || !surfaceM2 || surfaceM2 <= 0) return null;
  const low = Math.round((surfaceM2 * PASSOIRE_RENO_M2.low) / 100) * 100;
  const high = Math.round((surfaceM2 * PASSOIRE_RENO_M2.high) / 100) * 100;
  return { low, high, mid: Math.round((low + high) / 200) * 100 };
}

// ---------------------------------------------------------------------------
// 5. Contrôles de l'annonce
// ---------------------------------------------------------------------------

export type CheckLevel = "ok" | "warn" | "bad" | "info";
export type ListingCheck = { key: string; level: CheckLevel; title: string; detail: string };

/** Seuils officiels des étiquettes DPE (énergie primaire kWh/m²/an et émissions kg CO₂/m²/an), logements de 40 m² et plus. */
const DPE_ENERGY = [70, 110, 180, 250, 330, 420];
const DPE_GES = [6, 11, 30, 50, 70, 100];
const CLASSES = ["A", "B", "C", "D", "E", "F", "G"];

export type RegisteredDpe = {
  dpe_class: string | null;
  ges_class: string | null;
  date: string | null; // date d'établissement
  valid_until: string | null;
  surface_m2: number | null;
  energy_kwh_m2: number | null;
  ges_kg_m2: number | null;
  match: "exact" | "strong" | "approximate" | null;
};

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
};
const eur = (n: number) => `${Math.round(n).toLocaleString("fr-FR")}\u00a0€`;

export function listingChecks(input: {
  listingDpe: string | null;
  listingSurface: number | null;
  isApartment: boolean;
  price: number | null;
  agencyFees: number | null;
  registered: RegisteredDpe | null;
  now?: Date;
}): ListingCheck[] {
  const checks: ListingCheck[] = [];
  const now = input.now ?? new Date();
  const listingDpe = (input.listingDpe ?? "").trim().toUpperCase() || null;
  const reg = input.registered;
  const reliable = reg && (reg.match === "exact" || reg.match === "strong");

  // DPE annoncé vs DPE enregistré à l'ADEME
  if (reg?.dpe_class && reliable) {
    const dateTxt = reg.date ? ` du ${fmtDate(reg.date)}` : "";
    if (!listingDpe) {
      checks.push({ key: "dpe_found", level: "info", title: `DPE enregistré : classe ${reg.dpe_class}`, detail: `L'annonce n'indique pas de DPE ; un diagnostic${dateTxt} existe à cette adresse dans la base officielle de l'ADEME. Vérifiez qu'il s'agit bien du même logement.` });
    } else if (listingDpe !== reg.dpe_class) {
      const gap = Math.abs(CLASSES.indexOf(listingDpe) - CLASSES.indexOf(reg.dpe_class));
      checks.push({ key: "dpe_mismatch", level: gap >= 2 ? "bad" : "warn", title: `DPE annoncé ${listingDpe}, DPE enregistré ${reg.dpe_class}`, detail: `La base de l'ADEME contient un diagnostic${dateTxt} classé ${reg.dpe_class} à cette adresse. Il peut s'agir d'un autre logement de l'immeuble ou d'un DPE refait : demandez le numéro du DPE et vérifiez-le.` });
    } else {
      checks.push({ key: "dpe_match", level: "ok", title: `DPE ${listingDpe} confirmé`, detail: `Même classe que le diagnostic${dateTxt} enregistré à l'ADEME pour cette adresse.` });
    }
  } else if (listingDpe && reg?.dpe_class && !reliable) {
    checks.push({ key: "dpe_unsure", level: "info", title: "DPE : correspondance incertaine", detail: `Un DPE classé ${reg.dpe_class} existe près de cette adresse, mais rien ne garantit qu'il s'agit du même logement.` });
  } else if (!listingDpe) {
    checks.push({ key: "dpe_missing", level: "warn", title: "DPE absent de l'annonce", detail: "L'étiquette énergie doit figurer dans toute annonce de vente. Demandez le DPE complet avant d'aller plus loin." });
  }

  // Validité du DPE (les DPE réalisés avant le 1er juillet 2021 ne sont plus valables depuis le 1er janvier 2025)
  if (reg?.date && reliable) {
    const d = new Date(reg.date);
    if (!Number.isNaN(d.getTime()) && d < new Date("2021-07-01") && now >= new Date("2025-01-01")) {
      checks.push({ key: "dpe_expired", level: "warn", title: "DPE probablement périmé", detail: `Le diagnostic enregistré date du ${fmtDate(reg.date)} : les DPE réalisés avant juillet 2021 ne sont plus valables. Un nouveau DPE est obligatoire pour vendre ; la classe peut changer.` });
    }
  }

  // DPE proche d'un seuil (logements de 40 m² et plus, seuils de 2021)
  if (reg && reliable && reg.energy_kwh_m2 != null && (reg.surface_m2 ?? input.listingSurface ?? 0) >= 40) {
    const e = reg.energy_kwh_m2;
    const near = DPE_ENERGY.find((t) => e > t && e <= t * 1.06);
    if (near != null) {
      const better = CLASSES[DPE_ENERGY.indexOf(near)];
      checks.push({ key: "dpe_threshold", level: "info", title: "DPE juste au-dessus d'un seuil", detail: `${Math.round(e)} kWh/m²/an pour un seuil à ${near} : des travaux légers (isolation, chauffage) pourraient faire passer le logement en ${better}. Argument utile pour négocier ou valoriser.` });
    }
    if (reg.ges_kg_m2 != null) {
      const ges = reg.ges_kg_m2;
      const nearG = DPE_GES.find((t) => ges > t && ges <= t * 1.06);
      if (nearG != null && near == null) checks.push({ key: "ges_threshold", level: "info", title: "Émissions juste au-dessus d'un seuil", detail: `${Math.round(ges)} kg CO₂/m²/an pour un seuil à ${nearG} : l'étiquette dépend aussi des émissions, un changement d'énergie de chauffage peut la faire évoluer.` });
    }
  }

  // Surface annoncée vs surface du DPE, et loi Carrez
  if (input.listingSurface && reg?.surface_m2 && reliable) {
    const diff = (input.listingSurface - reg.surface_m2) / reg.surface_m2;
    if (Math.abs(diff) >= 0.1) {
      checks.push({ key: "surface_gap", level: "warn", title: "Surface à vérifier", detail: `L'annonce indique ${input.listingSurface.toLocaleString("fr-FR")} m², le DPE ${reg.surface_m2.toLocaleString("fr-FR")} m² (écart de ${Math.round(Math.abs(diff) * 100)} %). Demandez le mesurage${input.isApartment ? " loi Carrez" : ""} et l'origine du chiffre annoncé.` });
    }
  }
  if (input.isApartment) {
    checks.push({ key: "carrez", level: "info", title: "Surface loi Carrez", detail: "En copropriété, la surface Carrez figure obligatoirement dans le compromis. Si elle s'avère inférieure de plus de 5 % à celle de l'acte, vous pouvez demander une baisse de prix proportionnelle (dans l'année qui suit la vente)." });
  }

  // Honoraires d'agence
  if (input.price && input.price > 0 && input.agencyFees != null && input.agencyFees > 0) {
    const pct = (input.agencyFees / input.price) * 100;
    // Si les honoraires sont à la charge de l'acquéreur, les droits de mutation (~5,8 %) ne portent pas sur leur montant.
    const saving = input.agencyFees * 0.058;
    checks.push({
      key: "fees",
      level: pct > 8 ? "warn" : "info",
      title: `Honoraires : ${eur(input.agencyFees)} (${pct.toFixed(1).replace(".", ",")} % du prix)`,
      detail: `${pct > 8 ? "C'est au-dessus de la fourchette habituelle (4 à 8 %) : comparez avec le barème affiché par l'agence, qui est obligatoire. " : ""}S'ils sont à votre charge, les frais de notaire se calculent sur le prix hors honoraires : environ ${eur(saving)} d'économie, à faire préciser dans le compromis.`,
    });
  } else {
    checks.push({ key: "fees_unknown", level: "info", title: "Honoraires non renseignés", detail: "L'annonce doit dire qui paie les honoraires et leur montant en % du prix. L'agence doit aussi afficher son barème : demandez-le." });
  }

  return checks;
}
