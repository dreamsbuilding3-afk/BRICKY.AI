"use client";

import { useState } from "react";
import { useLocale } from "./LocaleProvider";
import "./homeExtras.css";

// Blocs ajoutés à l'accueil :
// - HeroTrust : trois repères de confiance sous le bouton « Analyser le bien » (téléphone) ;
// - HowItWorks : « Bricky en 2 minutes », avant la section des catégories de biens ;
// - CompareBricky : « Sans Bricky » / « Avec Bricky », une carte que l'on bascule avec le bouton rond ;
// - HomeFaq : questions fréquentes en accordéon.

function Icon({ name }: { name: "shield" | "clock" | "check" | "x" | "arrow" | "plus" }) {
  const common = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (name) {
    case "shield":
      return <svg {...common}><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></svg>;
    case "clock":
      return <svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>;
    case "check":
      return <svg {...common}><path d="M5 12.5l4.2 4.2L19 7" /></svg>;
    case "x":
      return <svg {...common}><path d="M6 6l12 12M18 6L6 18" /></svg>;
    case "arrow":
      return <svg {...common}><path d="M5 12h13M13 6l6 6-6 6" /></svg>;
    case "plus":
      return <svg {...common}><path d="M12 5v14M5 12h14" /></svg>;
  }
}

export function HeroTrust() {
  const { t } = useLocale();
  return (
    <ul className="hx-trust">
      <li><span className="hx-trust-ic hx-ic-orange"><Icon name="shield" /></span>{t("hx.trust.1")}</li>
      <li><span className="hx-trust-ic"><Icon name="clock" /></span>{t("hx.trust.2")}</li>
      <li><span className="hx-trust-ic hx-ic-green"><Icon name="check" /></span>{t("hx.trust.3")}</li>
    </ul>
  );
}

export function HowItWorks() {
  const { t } = useLocale();
  return (
    <section className="hx-how">
      <span className="hx-pill">{t("hx.how.pill")}</span>
      <h2 className="hx-how-title">{t("hx.how.title1")}<br />{t("hx.how.title2")}</h2>
      <p className="hx-how-text">{t("hx.how.text")}</p>
      <a className="hx-cta" href="/analyze">
        <span>{t("hx.how.cta")}</span>
        <span className="hx-cta-arrow"><Icon name="arrow" /></span>
      </a>
    </section>
  );
}


// Loupe réaliste (verre, cerclage métal, manche) : elle glisse vers le côté choisi.
// Côté « Avec Bricky », la brique Bricky apparaît grossie dans le verre.
function Loupe() {
  return (
    <svg className="hx-loupe-svg" viewBox="0 0 72 72" aria-hidden="true">
      <defs>
        <linearGradient id="hxRing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbfbfa" />
          <stop offset=".35" stopColor="#c9c7c1" />
          <stop offset=".6" stopColor="#8e8b84" />
          <stop offset="1" stopColor="#e4e2dd" />
        </linearGradient>
        <radialGradient id="hxGlass" cx=".38" cy=".32" r=".8">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".95" />
          <stop offset=".55" stopColor="#eef3f6" stopOpacity=".55" />
          <stop offset="1" stopColor="#c9d6de" stopOpacity=".7" />
        </radialGradient>
        <linearGradient id="hxHandle" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5a3a26" />
          <stop offset=".45" stopColor="#8a5a3a" />
          <stop offset="1" stopColor="#3b2416" />
        </linearGradient>
        <linearGradient id="hxCollar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9c9993" />
          <stop offset=".5" stopColor="#f2f1ee" />
          <stop offset="1" stopColor="#85827c" />
        </linearGradient>
        <linearGradient id="hxBrick" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff8a4d" />
          <stop offset="1" stopColor="#e5480f" />
        </linearGradient>
        <clipPath id="hxLens"><circle cx="29" cy="29" r="16.5" /></clipPath>
      </defs>
      {/* Manche */}
      <g transform="rotate(45 29 29)">
        <rect x="25.6" y="48" width="6.8" height="7" rx="1.2" fill="url(#hxCollar)" />
        <rect x="25" y="54.5" width="8" height="17" rx="4" fill="url(#hxHandle)" />
        <rect x="26.6" y="56" width="1.6" height="13" rx=".8" fill="#fff" opacity=".22" />
      </g>
      {/* Verre */}
      <circle cx="29" cy="29" r="16.5" fill="url(#hxGlass)" />
      <g className="hx-loupe-brick" clipPath="url(#hxLens)">
        <rect x="18" y="19.5" width="22" height="19" rx="5" fill="url(#hxBrick)" />
        <path d="M25.2 24h5.4c2.5 0 3.9 1.2 3.9 3 0 1.1-.6 2-1.6 2.4 1.3.4 2.1 1.4 2.1 2.7 0 2.1-1.6 3.4-4.3 3.4h-5.5V24zm2.6 2.1v2.6h2.5c1 0 1.6-.5 1.6-1.3s-.6-1.3-1.6-1.3h-2.5zm0 4.6v2.8h2.8c1.1 0 1.8-.5 1.8-1.4s-.7-1.4-1.8-1.4h-2.8z" fill="#fff" />
      </g>
      {/* Reflets */}
      <path d="M17.5 24.5a12.5 12.5 0 0 1 8.5-8.8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".9" />
      <path d="M38.8 35.5a12 12 0 0 1-4 4.2" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />
      {/* Cerclage */}
      <circle cx="29" cy="29" r="17.5" fill="none" stroke="url(#hxRing)" strokeWidth="4.2" />
      <circle cx="29" cy="29" r="15.3" fill="none" stroke="rgba(0,0,0,.18)" strokeWidth=".7" />
    </svg>
  );
}

const WITHOUT = ["1", "2", "3", "4", "5"];
const WITH = ["1", "2", "3", "4", "5"];

export function CompareBricky() {
  const { t } = useLocale();
  const [side, setSide] = useState<"without" | "with">("with");
  const isWith = side === "with";
  const items = isWith ? WITH : WITHOUT;
  return (
    <section className="hx-cmp">
      <h2 className="hx-cmp-head">
        {t("hx.cmp.head1")} <span className="hx-accent">{t("hx.cmp.head2")}</span>
      </h2>

      <div className="hx-cmp-tabs" role="tablist" aria-label={t("hx.cmp.aria")}>
        <button type="button" role="tab" aria-selected={!isWith} className={"hx-cmp-tab" + (!isWith ? " is-on" : "")} onClick={() => setSide("without")}>
          {t("hx.cmp.tabWithout")}
        </button>
        <button
          type="button"
          className={"hx-loupe" + (isWith ? " is-with" : "")}
          aria-label={t("hx.cmp.switch")}
          onClick={() => setSide(isWith ? "without" : "with")}
        >
          <Loupe />
        </button>
        <button type="button" role="tab" aria-selected={isWith} className={"hx-cmp-tab hx-tab-with" + (isWith ? " is-on" : "")} onClick={() => setSide("with")}>
          {t("hx.cmp.tabWith")}
        </button>
      </div>

      <div className={"hx-cmp-card" + (isWith ? " is-with" : "")} role="tabpanel" key={side}>
        <h3>{isWith ? t("hx.cmp.titleWith") : t("hx.cmp.titleWithout")}</h3>
        <ul>
          {items.map((n) => (
            <li key={n}>
              <span className={"hx-mark" + (isWith ? " hx-mark-ok" : " hx-mark-ko")}><Icon name={isWith ? "check" : "x"} /></span>
              {t(isWith ? `hx.cmp.with.${n}` : `hx.cmp.without.${n}`)}
            </li>
          ))}
        </ul>
        {isWith ? (
          <a className="hx-cta hx-cta-sm" href="/analyze">
            <span>{t("hx.cmp.cta")}</span>
            <span className="hx-cta-arrow"><Icon name="arrow" /></span>
          </a>
        ) : (
          <button type="button" className="hx-cmp-flip" onClick={() => setSide("with")}>{t("hx.cmp.seeWith")}</button>
        )}
      </div>
    </section>
  );
}

const FAQ = ["1", "2", "3", "4", "5", "6"];

export function HomeFaq() {
  const { t } = useLocale();
  const [open, setOpen] = useState<string | null>("1");
  return (
    <section className="hx-faq">
      <h2 className="hx-faq-title"><span className="hx-faq-first">{t("hx.faq.title").slice(0, 1)}</span>{t("hx.faq.title").slice(1)}</h2>
      <p className="hx-faq-sub">{t("hx.faq.sub")}</p>
      <div className="hx-faq-list">
        {FAQ.map((n) => {
          const isOpen = open === n;
          return (
            <div className={"hx-faq-item" + (isOpen ? " is-open" : "")} key={n}>
              <button type="button" className="hx-faq-q" aria-expanded={isOpen} aria-controls={"hx-faq-a" + n} onClick={() => setOpen(isOpen ? null : n)}>
                <span>{t(`hx.faq.q${n}`)}</span>
                <span className="hx-faq-ic"><Icon name="plus" /></span>
              </button>
              <div className="hx-faq-a" id={"hx-faq-a" + n} role="region" hidden={!isOpen}>
                <p>{t(`hx.faq.a${n}`)}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
