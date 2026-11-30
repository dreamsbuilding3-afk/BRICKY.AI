"use client";

import type { CSSProperties } from "react";
import { useLocale } from "./LocaleProvider";

// Fin de page : une phrase, un petit bouton, puis un écran (moniteur) qui montre
// l'appli Bricky en miniature. Les biens affichés sont des exemples.
type Row = { img: string; title: string; place: string; price: string; yield: string; score: number; verdict: "ok" | "check" | "no" };

const ROWS: Row[] = [
  { img: "immeuble", title: "Immeuble de rapport", place: "Saint-Étienne", price: "310 000 €", yield: "8,7 %", score: 82, verdict: "ok" },
  { img: "appartement", title: "Appartement T3", place: "Clermont-Ferrand", price: "142 000 €", yield: "6,1 %", score: 74, verdict: "ok" },
  { img: "maison", title: "Maison 4 pièces", place: "Nantes", price: "289 000 €", yield: "4,8 %", score: 68, verdict: "check" },
  { img: "villa", title: "Villa avec piscine", place: "Montpellier", price: "540 000 €", yield: "3,2 %", score: 51, verdict: "no" },
  { img: "commerce", title: "Local commercial", place: "Bordeaux", price: "175 000 €", yield: "7,4 %", score: 77, verdict: "ok" },
];

export function EndDemo() {
  const { t } = useLocale();
  const verdict = (v: Row["verdict"]) => t(v === "ok" ? "end.v.ok" : v === "check" ? "end.v.check" : "end.v.no");

  return (
    <section className="end" aria-labelledby="end-title">
      <h2 id="end-title" className="end-title">{t("end.title")}</h2>
      <a className="end-cta" href="/analyze">
        {t("end.cta")}
        <span className="end-cta-arrow" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </a>

      <div className="end-monitor" aria-hidden="true">
        <div className="end-screen">
          <aside className="end-side">
            <div className="end-brand"><img src="/mascot-avatar-round.png" alt="" /><b>Bricky</b></div>
            <span className="end-nav end-nav-on">{t("end.nav.biens")}</span>
            <span className="end-nav">{t("end.nav.new")}</span>
            <span className="end-nav">{t("end.nav.space")}</span>
            <span className="end-nav">{t("end.nav.dossiers")}</span>
          </aside>
          <div className="end-main">
            <div className="end-head">
              <b>{t("end.nav.biens")}</b>
              <span className="end-new">+ {t("end.nav.new")}</span>
            </div>
            <div className="end-filters">
              <span className="end-filter end-filter-on">{t("end.v.ok")} <i>3</i></span>
              <span className="end-filter">{t("end.v.check")} <i>1</i></span>
              <span className="end-filter">{t("end.v.no")} <i>1</i></span>
            </div>
            <div className="end-table">
              <div className="end-tr end-th">
                <span>{t("end.col.bien")}</span><span>{t("end.col.price")}</span><span>{t("end.col.yield")}</span><span>{t("end.col.verdict")}</span><span>Score</span>
              </div>
              {ROWS.map((r, i) => (
                <div className="end-tr" key={r.title} style={{ "--i": i } as CSSProperties}>
                  <span className="end-bien">
                    <img src={`/img/biens-3d/${r.img}.webp`} alt="" loading="lazy" decoding="async" />
                    <span><b>{r.title}</b><small>{r.place}</small></span>
                  </span>
                  <span>{r.price}</span>
                  <span>{r.yield}</span>
                  <span><em className={"end-pill end-pill-" + r.verdict}>{verdict(r.verdict)}</em></span>
                  <span className="end-score"><i style={{ width: `${r.score}%` }} />{r.score}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="end-stand" />
        <div className="end-foot" />
      </div>
    </section>
  );
}
