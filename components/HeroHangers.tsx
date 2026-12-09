"use client";

import { useLocale } from "./LocaleProvider";

// Décor des côtés du haut de l'accueil (bureau) : un fil tendu depuis le bord de l'écran
// jusqu'à un clou, des fiches en papier quadrillé et une étiquette sombre accrochées
// par des trombones orange, et une fiche floue au premier plan. Styles : app/gen-end.css (.hh-*).

// Fil : part hors de l'écran en ligne droite, se courbe sans cassure (tangente continue)
// et finit sur un clou en (300, 30). Les trombones tombent sur la courbe (app/gen-end.css).
const WIRE = "M -1200 -150 L -10 20 C 90 34 200 70 300 30";

function Clip() {
  return (
    <svg className="hh-clip" viewBox="0 0 24 56" aria-hidden="true">
      <path d="M8 22V9.5a4.5 4.5 0 0 1 9 0V40a7 7 0 0 1-14 0V15" />
    </svg>
  );
}

function Card({ big, small, className }: { big: string; small: string; className: string }) {
  return (
    <div className={`hh-hang ${className}`}>
      <Clip />
      <div className="hh-card">
        <b>{big}</b>
        <span>{small}</span>
      </div>
    </div>
  );
}

function Tag({ text, className }: { text: string; className: string }) {
  return (
    <div className={`hh-hang ${className}`}>
      <Clip />
      <div className="hh-tag">
        <i className="hh-eyelet" />
        <span>{text}</span>
      </div>
    </div>
  );
}

function Wire() {
  return (
    <svg className="hh-wire" viewBox="0 0 320 140" aria-hidden="true">
      <path d={WIRE} />
      <circle className="hh-nail" cx="300" cy="30" r="5" />
    </svg>
  );
}

export function HeroHangers() {
  const { t } = useLocale();
  return (
    <div className="hero-hangers" aria-hidden="true">
      <div className="hh-group hh-left">
        <Wire />
        <Card className="hh-a" big={t("hang.l.big")} small={t("hang.l.small")} />
        <Tag className="hh-b" text={t("hang.l.tag")} />
        <Card className="hh-fg" big={t("hang.fg.big")} small={t("hang.fg.small")} />
      </div>
      <div className="hh-group hh-right">
        <Wire />
        <Card className="hh-a" big={t("hang.r.big")} small={t("hang.r.small")} />
        <Tag className="hh-b" text={t("hang.r.tag")} />
      </div>
    </div>
  );
}
