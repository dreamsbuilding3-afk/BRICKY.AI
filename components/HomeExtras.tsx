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


// Grande loupe réaliste (cerclage chromé, verre bombé, manche en bois) : elle glisse vers le côté
// choisi et grossit dans son verre le mot de ce côté (« BRICKY » ou « GALÈRE »).
function Loupe({ isWith, word, line }: { isWith: boolean; word: string; line: string }) {
  return (
    <span className="lp" aria-hidden="true">
      <span className="lp-handle"><span className="lp-ferrule" /><span className="lp-wood" /></span>
      <span className="lp-ring">
        <span className="lp-glass">
          <span className={"lp-zoom" + (isWith ? " is-with" : "")} key={word}>
            <span className="lp-word">{word}</span>
            <span className="lp-line">{line}</span>
          </span>
          <span className="lp-shine" />
        </span>
      </span>
    </span>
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
          <Loupe isWith={isWith} word={isWith ? t("hx.cmp.lensWith") : t("hx.cmp.lensWithout")} line={isWith ? t("hx.cmp.lensWithLine") : t("hx.cmp.lensWithoutLine")} />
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
