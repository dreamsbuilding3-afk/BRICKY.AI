"use client";

// Lecture d'une analyse adaptée automatiquement au profil choisi dans le questionnaire
// d'accueil : explications en clair pour un primo-accédant ou un primo-investisseur,
// chiffres clés pour un investisseur expérimenté ou un professionnel, et un raccourci
// vers ce qui compte pour l'objectif choisi. Tout vient des chiffres réels de l'analyse.
import { isHomeBuyer, readingLevel, type OnboardingProfile } from "../lib/onboardingProfile";
import "./profileInsights.css";

export type InsightNumbers = {
  grossYieldPct: number | null;
  netYieldPct: number | null;
  monthlyRent: number | null;
  monthlyPayment: number | null;
  monthlyCashflow: number | null;
  priceM2: number | null;
  marketMedianM2: number | null;
  riskCount: number;
  highSignals: number;
  missingCount: number;
  score: number | null;
  verdictLabel: string;
  confidence: number | null;
};

const eur = (v: number) => `${Math.round(Math.abs(v)).toLocaleString("fr-FR")} €`;
const pct = (v: number) => `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

function marketGap(n: InsightNumbers): number | null {
  if (!n.priceM2 || !n.marketMedianM2) return null;
  return Math.round(((n.priceM2 - n.marketMedianM2) / n.marketMedianM2) * 100);
}

function goalShortcut(goal: string | null, n: InsightNumbers): { text: string; href: string; cta: string } | null {
  switch (goal) {
    case "Évaluer rapidement un bien avant d'acheter":
      return { text: `Verdict : ${n.verdictLabel}${n.score != null ? `, ${n.score}/100` : ""}.`, href: "#pourquoi", cta: "Voir pourquoi" };
    case "Optimiser le rendement locatif":
      return { text: "Jouez sur l’apport, le taux et la durée pour améliorer le cash-flow.", href: "#simulateur", cta: "Ouvrir le simulateur" };
    case "Sécuriser mon investissement, éviter les pièges":
      return { text: `${plural(n.riskCount, "point de vigilance", "points de vigilance")} et ${plural(n.missingCount, "donnée manquante", "données manquantes")} à vérifier.`, href: n.riskCount > 0 ? "#vigilance" : "#manquantes", cta: "Voir les points à vérifier" };
    case "Comparer plusieurs biens entre eux":
      return { text: "Comparez ce bien avec vos autres analyses, côte à côte.", href: "/compare", cta: "Comparer mes biens" };
    default:
      return null;
  }
}

export function ProfileInsights({ who, numbers: n }: { who: OnboardingProfile | null; numbers: InsightNumbers }) {
  const level = who ? readingLevel(who.profile) : null;
  if (!who || !level) return null;
  const home = isHomeBuyer(who.profile);
  const gap = marketGap(n);
  const shortcut = goalShortcut(who.goal, n);

  const plain: string[] = [];
  if (level === "beginner") {
    if (gap != null) plain.push(Math.abs(gap) < 3 ? "Le prix au m² est dans la moyenne des ventes du quartier." : `Le prix au m² est ${Math.abs(gap)} % ${gap > 0 ? "au-dessus" : "en dessous"} des ventes du quartier.`);
    if (home) {
      if (n.monthlyPayment && n.monthlyPayment > 0) plain.push(`Votre mensualité de crédit serait d’environ ${eur(n.monthlyPayment)} par mois.`);
    } else {
      if (n.grossYieldPct != null && n.grossYieldPct > 0) plain.push(`Chaque année, les loyers représenteraient ${pct(n.grossYieldPct)} du prix, avant charges et crédit.`);
      if (n.monthlyCashflow != null && n.monthlyPayment && n.monthlyRent) plain.push(n.monthlyCashflow < 0 ? `Avec le crédit et les charges, il faudrait ajouter environ ${eur(n.monthlyCashflow)} par mois de votre poche.` : `Après crédit et charges, il resterait environ ${eur(n.monthlyCashflow)} par mois.`);
    }
    plain.push(n.riskCount > 0 ? `Bricky a relevé ${plural(n.riskCount, "point de vigilance", "points de vigilance")} à vérifier avant de signer.` : "Aucun point de vigilance relevé sur les données disponibles.");
    if (n.missingCount > 0) plain.push(n.missingCount > 1 ? `${n.missingCount} informations manquent : complétez-les pour un verdict plus fiable.` : "1 information manque : complétez-la pour un verdict plus fiable.");
  }

  const tiles: { label: string; value: string }[] = [];
  if (level === "expert") {
    if (n.netYieldPct != null) tiles.push({ label: "Rendement net", value: pct(n.netYieldPct) });
    if (n.monthlyCashflow != null && n.monthlyPayment) tiles.push({ label: "Cash-flow", value: `${n.monthlyCashflow < 0 ? "−" : "+"}${eur(n.monthlyCashflow)}/mois` });
    if (gap != null) tiles.push({ label: "Écart au marché", value: `${gap > 0 ? "+" : ""}${gap} %` });
    tiles.push({ label: "Signaux forts", value: String(n.highSignals) });
    if (n.confidence != null) tiles.push({ label: "Confiance", value: `${Math.round(n.confidence)} %` });
  }

  return (
    <div className="pi">
      <div className="pi-head">
        <span className="pi-title">{level === "beginner" ? "En clair, pour vous" : "L’essentiel en chiffres"}</span>
        <span className="pi-chip">Adapté à votre profil · {who.profile}</span>
      </div>
      {level === "beginner" && plain.length > 0 && (
        <ul className="pi-plain">{plain.map((line) => <li key={line}>{line}</li>)}</ul>
      )}
      {level === "expert" && tiles.length > 0 && (
        <div className="pi-tiles">{tiles.map((t) => <div key={t.label} className="pi-tile"><span>{t.label}</span><b>{t.value}</b></div>)}</div>
      )}
      {shortcut && (
        <div className="pi-goal">
          <span className="pi-goal-label">Votre objectif</span>
          <span className="pi-goal-text">{shortcut.text}</span>
          <a className="pi-goal-link" href={shortcut.href}>{shortcut.cta} →</a>
        </div>
      )}
    </div>
  );
}
