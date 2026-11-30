"use client";

import { useLocale } from "./LocaleProvider";

// Section « Bricky génère votre dossier à partir de sources officielles ».
// Un éventail de feuilles « DOSSIER » (exemples fictifs), puis un vrai formulaire :
// le lien collé part sur /analyze comme celui du hero.
type Sheet = { ref: string; title: string; place: string; price: string; rent: string; gross: string; cash: string; score: string; verdict: "check" | "ok" };

const SHEETS: Sheet[] = [
  { ref: "BRK-2026-7F21A0", title: "Maison 4 pièces", place: "Nantes · 92 m²", price: "289 000 €", rent: "1 150 €/mois", gross: "4,8 %", cash: "−62 €/mois", score: "68", verdict: "check" },
  { ref: "BRK-2026-3C8E14", title: "Studio meublé", place: "Lille · 21 m²", price: "98 000 €", rent: "560 €/mois", gross: "6,9 %", cash: "+74 €/mois", score: "77", verdict: "ok" },
  { ref: "BRK-2026-A0E95B", title: "Appartement T2", place: "Lyon 7e · 42 m²", price: "189 000 €", rent: "780 €/mois", gross: "5,0 %", cash: "−38 €/mois", score: "71", verdict: "check" },
  { ref: "BRK-2026-5D02C7", title: "Appartement T3", place: "Clermont-Ferrand · 64 m²", price: "142 000 €", rent: "720 €/mois", gross: "6,1 %", cash: "+41 €/mois", score: "74", verdict: "ok" },
  { ref: "BRK-2026-E81F87", title: "Immeuble de rapport", place: "Saint-Étienne · 180 m²", price: "310 000 €", rent: "2 240 €/mois", gross: "8,7 %", cash: "+310 €/mois", score: "82", verdict: "ok" },
];

function DossierSheet({ s, verdictLabel, t }: { s: Sheet; verdictLabel: string; t: (k: string) => string }) {
  return (
    <div className="gen-sheet">
      <div className="gen-sheet-top">
        <span className="gen-logo"><i /><i /></span>
        <span className="gen-ref">{s.ref}</span>
      </div>
      <b className="gen-word">DOSSIER</b>
      <div className="gen-meta">
        <div>
          <strong>{s.title}</strong>
          <span>{s.place}</span>
        </div>
        <strong className={"gen-v gen-v-" + s.verdict}>{verdictLabel}</strong>
      </div>
      <div className="gen-tr"><span>{t("gen.row.price")}</span><span>{s.price}</span></div>
      <div className="gen-tr"><span>{t("gen.row.rent")}</span><span>{s.rent}</span></div>
      <div className="gen-tr"><span>{t("gen.row.gross")}</span><span>{s.gross}</span></div>
      <div className="gen-tr"><span>{t("gen.row.cash")}</span><span>{s.cash}</span></div>
      <div className="gen-total"><span>{t("gen.row.score")}</span><b>{s.score}<small>/100</small></b></div>
    </div>
  );
}

export function GenDossier() {
  const { t } = useLocale();
  const verdict = (v: Sheet["verdict"]) => (v === "ok" ? t("gen.verdictOk") : t("gen.verdictCheck"));

  return (
    <section className="gen" aria-labelledby="gen-title">
      <span className="gen-chip">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l1.8 5.6L19.5 9l-5.7 1.5L12 16l-1.8-5.5L4.5 9l5.7-1.4L12 2zM19 14l.9 2.6L22.5 17l-2.6.9L19 20.5l-.9-2.6-2.6-.9 2.6-.9L19 14zM5 15l.7 2 2 .7-2 .7L5 20.4l-.7-2-2-.7 2-.7L5 15z" fill="currentColor" /></svg>
        {t("gen.chip")}
      </span>
      <h2 id="gen-title" className="gen-title">
        {t("gen.titlePre")} <span className="gen-accent">{t("gen.titleAccent")}</span>
      </h2>
      <p className="gen-sub">{t("gen.sub")}</p>

      <div className="gen-fan" aria-hidden="true">
        {SHEETS.map((s, i) => (
          <div className="gen-fan-item" data-i={i} key={s.ref}>
            <DossierSheet s={s} verdictLabel={verdict(s.verdict)} t={t} />
          </div>
        ))}
      </div>
      <p className="gen-example">{t("gen.example")}</p>

      <form className="gen-form" action="/analyze">
        <div className="gen-row">
          <div className="gen-source-card">
            <img src="/img/biens/villa.webp" alt="" loading="lazy" decoding="async" />
            <div className="gen-source-text">
              <b>{t("gen.sourceTitle")}</b>
              <span>{t("gen.sourceDesc")}</span>
            </div>
          </div>
          <label className="gen-input-card">
            <span className="gen-input-label">{t("gen.inputLabel")}</span>
            <textarea
              name="url"
              rows={3}
              placeholder={t("gen.inputPlaceholder")}
              onKeyDown={(e) => {
                // Entrée envoie (comme le champ du hero), Maj + Entrée garde le retour à la ligne.
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
            />
          </label>
        </div>
        <ul className="gen-sources" aria-label={t("gen.sourcesAria")}>
          <li><i className="gen-dot gen-dot-1" />DVF</li>
          <li><i className="gen-dot gen-dot-2" />Cadastre</li>
          <li><i className="gen-dot gen-dot-3" />Géorisques</li>
          <li><i className="gen-dot gen-dot-4" />PLU</li>
        </ul>
        <button type="submit" className="gen-submit">
          {t("gen.submit")}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" fill="currentColor" /></svg>
        </button>
      </form>
    </section>
  );
}
