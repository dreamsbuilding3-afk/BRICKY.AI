"use client";

// Pendant l'analyse, on montre le vrai travail fait par le serveur (étapes de
// app/api/properties/analyze/route.ts, dans le même ordre) au lieu d'un simple
// « Analyse en cours… ». Une fois la réponse reçue, chaque étape affiche son
// résultat réel (nombre de ventes DVF trouvées, loyer de référence, distances).
import { useEffect, useRef, useState } from "react";
import "./analysisWork.css";

export type AnalysisWorkSummary = {
  geocoded?: boolean;
  comparables_found?: number | null;
  rent_reference_m2?: number | null;
  distance_city_center_km?: number | null;
  distance_beach_km?: number | null;
  duration_ms?: number;
  timings_ms?: Record<string, number>;
};

type StepKey = "geocode" | "score" | "dvf" | "rent" | "distances";
type Step = { key: StepKey; title: string; source: string; needs: "address" | "surface" | null };

const STEPS: Step[] = [
  { key: "geocode", title: "Localisation de l’adresse", source: "Base Adresse Nationale", needs: "address" },
  { key: "score", title: "Calcul du rendement, du cash-flow et des risques", source: "Moteur Bricky", needs: null },
  { key: "dvf", title: "Recherche des ventes comparables autour du bien", source: "DVF · ventes enregistrées chez le notaire", needs: "address" },
  { key: "rent", title: "Loyer de référence du secteur", source: "Carte des loyers (ANIL)", needs: "surface" },
  { key: "distances", title: "Distances au centre-ville et à la plage", source: "OpenStreetMap", needs: "address" },
];

const STEP_MS = 1500;
const km = (v: number) => `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`;

function outcome(key: StepKey, s: AnalysisWorkSummary): { ok: boolean; text: string } {
  if (!s.geocoded && key !== "geocode" && key !== "score") return { ok: false, text: "Adresse non localisée" };
  switch (key) {
    case "geocode": return s.geocoded ? { ok: true, text: "Adresse localisée" } : { ok: false, text: "Adresse introuvable" };
    case "score": return { ok: true, text: "Score et verdict calculés" };
    case "dvf": {
      const n = s.comparables_found;
      if (n == null) return { ok: false, text: "Source indisponible" };
      return n > 0 ? { ok: true, text: `${n} vente${n > 1 ? "s" : ""} comparable${n > 1 ? "s" : ""} trouvée${n > 1 ? "s" : ""}` } : { ok: false, text: "Aucune vente comparable à proximité" };
    }
    case "rent": return s.rent_reference_m2 ? { ok: true, text: `${s.rent_reference_m2.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} €/m² par mois` } : { ok: false, text: "Pas de référence pour ce secteur" };
    case "distances": {
      const parts = [s.distance_city_center_km != null ? `centre à ${km(s.distance_city_center_km)}` : null, s.distance_beach_km != null ? `plage à ${km(s.distance_beach_km)}` : null].filter(Boolean);
      return parts.length ? { ok: true, text: parts.join(" · ").replace(/^c/, "C") } : { ok: false, text: "Non trouvées" };
    }
  }
}

export function AnalysisWork({ loading, hasAddress, hasSurface, summary, elapsedMs }: { loading: boolean; hasAddress: boolean; hasSurface: boolean; summary: AnalysisWorkSummary | null; elapsedMs?: number | null }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [tick, setTick] = useState(0);
  const runnable = STEPS.filter((st) => (st.needs === "address" ? hasAddress : st.needs === "surface" ? hasSurface && hasAddress : true));

  useEffect(() => {
    if (!loading) return;
    setTick(0);
    boxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    const id = window.setInterval(() => setTick((t) => t + 1), STEP_MS);
    return () => window.clearInterval(id);
  }, [loading]);

  if (!loading && !summary) return null;
  // Pendant le chargement, l'étape en cours avance avec le temps et s'arrête sur la dernière, jusqu'à la réponse.
  const current = Math.min(tick, runnable.length - 1);

  return (
    <div ref={boxRef} className={`aw ${loading ? "aw-live" : "aw-done"}`} aria-live="polite">
      <div className="aw-head">
        <span className="aw-title">{loading ? "Bricky analyse votre bien" : "Ce que Bricky a vérifié"}</span>
        <span className="aw-count">{loading ? `${Math.min(current, runnable.length)} / ${runnable.length}` : elapsedMs ? `Fait en ${Math.max(1, Math.round(elapsedMs / 1000))} s` : `${runnable.length} / ${runnable.length}`}</span>
      </div>
      <ol className="aw-steps">
        {STEPS.map((st) => {
          const idx = runnable.indexOf(st);
          const skipped = idx === -1;
          let state: "todo" | "run" | "ok" | "warn" | "skip" = "todo";
          let detail = st.source;
          if (skipped) { state = "skip"; detail = st.needs === "surface" ? "Nécessite l’adresse et la surface" : "Nécessite l’adresse du bien"; }
          else if (loading) state = idx < current ? "ok" : idx === current ? "run" : "todo";
          else if (summary) { const o = outcome(st.key, summary); state = o.ok ? "ok" : "warn"; detail = `${o.text} · ${st.source}`; }
          return (
            <li key={st.key} className={`aw-step aw-${state}`}>
              <span className="aw-ic" aria-hidden="true">
                {state === "ok" && <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg>}
                {state === "warn" && <svg viewBox="0 0 16 16"><path d="M4 8h8" /></svg>}
                {state === "skip" && <svg viewBox="0 0 16 16"><path d="M4 8h8" /></svg>}
              </span>
              <span className="aw-txt">
                <span className="aw-step-title">{st.title}</span>
                <span className="aw-step-src">{detail}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
