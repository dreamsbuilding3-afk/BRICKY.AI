"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocale } from "./LocaleProvider";

/* Visuel d'ouverture de la page Tarifs : un grand « 5 € » chromé (le prix d'une analyse) en relief,
   un dossier Bricky en métal noir brossé derrière, des étincelles, sur fond nuit
   traversé de lumière orange. Tout est en SVG / CSS : net à toutes les tailles. */

const Sparkle = ({ className }: { className: string }) => (
  <svg className={"ph-sparkle " + className} viewBox="0 0 40 40" aria-hidden="true">
    <path d="M20 0 C21.6 12 28 18.4 40 20 C28 21.6 21.6 28 20 40 C18.4 28 12 21.6 0 20 C12 18.4 18.4 12 20 0 Z" fill="url(#ph-chrome)" filter="url(#ph-bevel-s)" />
  </svg>
);

const DEPTH = Array.from({ length: 18 }, (_, i) => i + 1);

export default function PricingHero() {
  const { t } = useLocale();
  // reflet animé seulement si le visiteur accepte les animations
  const [sweep, setSweep] = useState(false);
  useEffect(() => { setSweep(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  return (
    <section className="pricing-hero" aria-labelledby="pricing-hero-title">
      <div className="ph-stage" aria-hidden="true">
        {/* dégradés partagés */}
        <svg width="0" height="0" style={{ position: "absolute" }}>
          <defs>
            {/* chrome poli : bandes claires / sombres comme un reflet d'environnement */}
            <linearGradient id="ph-chrome" x1="0" y1="0" x2="0.38" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset=".1" stopColor="#eceef3" />
              <stop offset=".22" stopColor="#aeb1bb" />
              <stop offset=".31" stopColor="#3f434d" />
              <stop offset=".39" stopColor="#c2c5cd" />
              <stop offset=".5" stopColor="#ffffff" />
              <stop offset=".6" stopColor="#d4d6dc" />
              <stop offset=".69" stopColor="#5f636d" />
              <stop offset=".78" stopColor="#9a9da7" />
              <stop offset=".9" stopColor="#e9eaee" />
              <stop offset="1" stopColor="#c3c5cc" />
            </linearGradient>
            {/* tranches : métal orange anodisé, éclairé côté face */}
            <linearGradient id="ph-side" x1="0" y1="0" x2=".7" y2="1">
              <stop offset="0" stopColor="#ffc6a3" />
              <stop offset=".16" stopColor="#ff7d36" />
              <stop offset=".4" stopColor="#e2470d" />
              <stop offset=".68" stopColor="#7c2405" />
              <stop offset="1" stopColor="#2a0b02" />
            </linearGradient>
            <linearGradient id="ph-rim" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" stopOpacity=".95" />
              <stop offset=".5" stopColor="#ffffff" stopOpacity=".35" />
              <stop offset="1" stopColor="#ffffff" stopOpacity=".7" />
            </linearGradient>
            {/* reflet qui balaie la face */}
            <linearGradient id="ph-glint" x1="0" y1="0" x2="1" y2=".35">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset=".44" stopColor="#fff" stopOpacity="0" />
              <stop offset=".5" stopColor="#fff" stopOpacity=".85" />
              <stop offset=".56" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
              {sweep && <animateTransform attributeName="gradientTransform" type="translate" values="-1.2 0; -1.2 0; 1.2 0" keyTimes="0; .55; 1" dur="6s" repeatCount="indefinite" />}
            </linearGradient>
            {/* biseau éclairé + métal brossé */}
            <filter id="ph-bevel" x="-8%" y="-8%" width="116%" height="116%" colorInterpolationFilters="sRGB">
              <feGaussianBlur in="SourceAlpha" stdDeviation="2" result="b" />
              <feSpecularLighting in="b" surfaceScale="4" specularConstant="1" specularExponent="30" lightingColor="#ffffff" result="s">
                <feDistantLight azimuth="235" elevation="40" />
              </feSpecularLighting>
              <feComposite in="s" in2="SourceAlpha" operator="in" result="si" />
              <feTurbulence type="fractalNoise" baseFrequency="0.004 0.8" numOctaves="2" seed="7" result="n" />
              <feColorMatrix in="n" type="saturate" values="0" result="ng" />
              <feComponentTransfer in="ng" result="nl">
                <feFuncR type="linear" slope=".5" intercept=".25" />
                <feFuncG type="linear" slope=".5" intercept=".25" />
                <feFuncB type="linear" slope=".5" intercept=".25" />
                <feFuncA type="linear" slope="0" intercept="1" />
              </feComponentTransfer>
              <feBlend in="nl" in2="SourceGraphic" mode="soft-light" result="br" />
              <feComposite in="br" in2="SourceAlpha" operator="in" result="bri" />
              <feComposite in="bri" in2="si" operator="arithmetic" k1="0" k2="1" k3=".6" k4="0" />
            </filter>
            <filter id="ph-bevel-s" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
              <feGaussianBlur in="SourceAlpha" stdDeviation=".7" result="b" />
              <feSpecularLighting in="b" surfaceScale="2.5" specularConstant="1.2" specularExponent="20" lightingColor="#ffffff" result="s">
                <feDistantLight azimuth="235" elevation="42" />
              </feSpecularLighting>
              <feComposite in="s" in2="SourceAlpha" operator="in" result="si" />
              <feComposite in="SourceGraphic" in2="si" operator="arithmetic" k1="0" k2="1" k3=".9" k4="0" />
            </filter>
          </defs>
        </svg>

        {/* dossier Bricky en métal noir brossé */}
        <div className="ph-card">
          <div className="ph-card-top">
            <span className="ph-card-mark">B</span>
            <span className="ph-card-label">{t("pricing.hero.cardLabel")}</span>
            <img className="ph-card-house" src="/img/biens-3d/maison.webp" alt="" width="56" height="56" decoding="async" />
          </div>
          <div className="ph-card-score">
            <span>{t("pricing.hero.cardScore")}</span>
            <strong>82<small>/100</small></strong>
            <i><b /></i>
          </div>
          <div className="ph-card-foot">
            <span>{t("pricing.hero.cardNumber")}</span>
            <span>{t("pricing.hero.cardSub")}</span>
          </div>
        </div>

        {/* grand 5 € chromé en relief */}
        <svg className="ph-zero" viewBox="0 0 380 320">
          <g className="ph-glyphs">
            {/* relief : des couches de plus en plus sombres vers l'arrière, sur une ombre de fond */}
            <text x={150 + 19 * 1.1} y={272 + 19 * 0.75} className="ph-zero-txt" fill="#1a0802">5</text>
            {DEPTH.slice().reverse().map((i) => (
              <text key={"z" + i} x={150 + i * 1.1} y={272 + i * 0.75} className="ph-zero-txt" fill="url(#ph-side)" opacity={1 - (i / 18) * 0.55}>5</text>
            ))}
            <text x="150" y="272" className="ph-zero-txt" fill="url(#ph-chrome)" filter="url(#ph-bevel)">5</text>
            <text x="150" y="272" className="ph-zero-txt" fill="url(#ph-glint)" style={{ mixBlendMode: "screen" }}>5</text>
            <text x="150" y="272" className="ph-zero-txt" fill="none" stroke="url(#ph-rim)" strokeWidth="1.4">5</text>
            <text x={300 + 11 * 0.9} y={150 + 11 * 0.6} className="ph-euro-txt" fill="#1a0802">€</text>
            {DEPTH.slice(0, 10).reverse().map((i) => (
              <text key={"e" + i} x={300 + i * 0.9} y={150 + i * 0.6} className="ph-euro-txt" fill="url(#ph-side)" opacity={1 - (i / 10) * 0.5}>€</text>
            ))}
            <text x="300" y="150" className="ph-euro-txt" fill="url(#ph-chrome)" filter="url(#ph-bevel)">€</text>
            <text x="300" y="150" className="ph-euro-txt" fill="url(#ph-glint)" style={{ mixBlendMode: "screen" }}>€</text>
            <text x="300" y="150" className="ph-euro-txt" fill="none" stroke="url(#ph-rim)" strokeWidth="1.1">€</text>
          </g>
        </svg>

        <Sparkle className="ph-sparkle-1" />
        <Sparkle className="ph-sparkle-2" />
        <Sparkle className="ph-sparkle-3" />
      </div>

      <div className="ph-copy">
        <span className="ph-chip"><span className="ph-chip-mark">B</span>Bricky</span>
        <h2 id="pricing-hero-title">
          <span className="ph-title-1">{t("pricing.hero.title1")}</span>
          <span className="ph-title-2">{t("pricing.hero.title2")}</span>
        </h2>
        <p className="ph-sub">{t("pricing.hero.sub")}</p>
        <Link href="/checkout?plan=unite" className="ph-cta">
          {t("pricing.hero.cta")}
          <span className="ph-cta-arrow" aria-hidden="true">↗</span>
        </Link>
      </div>
    </section>
  );
}
