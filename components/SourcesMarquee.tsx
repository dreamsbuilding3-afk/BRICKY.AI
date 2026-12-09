"use client";

import type { CSSProperties } from "react";
import { useLocale } from "./LocaleProvider";

// Logos des grands sites d'annonces, en couleurs d'origine, sur une seule ligne qui défile
// (public/img/sites/*.webp, fond transparent). En thème sombre, la version monochrome
// (*-mono.webp, blanche) sert de masque : tous les logos passent en une seule teinte claire.
// `ratio` = largeur / hauteur de l'image.
const SITES: { slug: string; name: string; ratio: number; text?: string }[] = [
  { slug: "leboncoin", name: "Leboncoin", ratio: 5.308 },
  { slug: "seloger", name: "SeLoger", ratio: 4.083 },
  { slug: "bienici", name: "Bien'ici", ratio: 0.883, text: "bien'ici" },
  { slug: "figaro-immo", name: "Figaro Immobilier", ratio: 2.767 },
  { slug: "green-acres", name: "Green-Acres", ratio: 6.575 },
  { slug: "immobilier-notaires", name: "Immobilier.notaires", ratio: 1.533 },
  { slug: "century-21", name: "Century 21", ratio: 0.783 },
  { slug: "laforet", name: "Laforêt", ratio: 4.483 },
  { slug: "guy-hoquet", name: "Guy Hoquet", ratio: 2.442 },
  { slug: "foncia", name: "Foncia", ratio: 3.333 },
  { slug: "nestenn", name: "Nestenn", ratio: 2.483 },
  { slug: "iad", name: "iad immobilier", ratio: 1.442 },
];

// Même poids visuel pour tous : hauteur choisie pour une surface à peu près égale,
// entre 22 et 40 px (les marques carrées montent, les longs mots descendent).
const heightOf = (ratio: number) => Math.round(Math.min(40, Math.max(22, Math.sqrt(2704 / ratio))));

function Row({ hidden }: { hidden?: boolean }) {
  return (
    <div className="lm-group" aria-hidden={hidden || undefined}>
      {SITES.map((s) => {
        const h = heightOf(s.ratio);
        const style = { "--h": `${h}px`, "--w": `${Math.round(h * s.ratio)}px` } as CSSProperties;
        return (
          <span key={s.slug} className="lm-logo">
            <img src={`/img/sites/${s.slug}.webp`} alt={hidden ? "" : s.name} style={style} decoding="async" />
            <i className="lm-mono" style={{ ...style, "--m": `url(/img/sites/${s.slug}-mono.webp)` } as CSSProperties} />
            {s.text && <b aria-hidden="true">{s.text}</b>}
          </span>
        );
      })}
    </div>
  );
}

export function SourcesMarquee() {
  const { t } = useLocale();
  return (
    <section className="lm-section" aria-label={t("sources.title")}>
      <p className="lm-title">{t("sources.title")}</p>
      <div className="lm-rows">
        <div className="lm-track">
          <Row />
          <Row hidden />
        </div>
      </div>
    </section>
  );
}
