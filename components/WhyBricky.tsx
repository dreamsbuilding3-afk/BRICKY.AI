"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "./LocaleProvider";

// Section « pourquoi Bricky » juste après le hero, en deux temps :
// - à gauche, le titre s'allume mot par mot, en boucle (les mots passent du gris à l'encre) ;
// - à droite, une carte « story » fait défiler des biens d'exemple (photos de l'ancienne section
//   PropertyFan) : un chiffre d'analyse qui compte jusqu'à sa valeur, une légende qui sort du flou,
//   une barre de progression par bien. Entre deux biens, la photo se floute et se fond dans la suivante.
// La carte se met en pause au survol, au focus, hors écran et avec le bouton pause ; elle ne défile
// pas toute seule si l'utilisateur a demandé moins d'animations. Les chiffres sont des exemples,
// annoncés comme tels sur la carte (« Exemple d'analyse »).

type Story = {
  code: string;
  label: string;
  img: string;
  value: number;
  decimals: number;
  sign?: boolean;
  unit: string; // « % », « /100 », « €/mois » (clé) ou rien
  trend: "up" | "down" | "none";
};

const STORIES: Story[] = [
  { code: "penthouse", label: "ptype.short.penthouse", img: "/img/biens/penthouse.webp", value: 82, decimals: 0, unit: "/100", trend: "up" },
  { code: "immeuble", label: "ptype.short.immeuble", img: "/img/biens/immeuble.webp", value: 6.1, decimals: 1, unit: "%", trend: "up" },
  { code: "maison", label: "ptype.short.maison", img: "/img/biens/maison.webp", value: -8, decimals: 0, sign: true, unit: "%", trend: "down" },
  { code: "villa", label: "ptype.villa", img: "/img/biens/villa.webp", value: 3, decimals: 0, unit: "", trend: "none" },
  { code: "appartement", label: "ptype.short.appartement", img: "/img/biens/appartement.webp", value: 180, decimals: 0, sign: true, unit: "why.story.perMonth", trend: "up" },
];
const N = STORIES.length;
const STORY_MS = 5200;

const LINE = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" } as const;

// Chiffre qui compte de 0 à sa valeur à chaque nouveau bien.
function useCountUp(target: number, key: number, animate: boolean) {
  const [v, setV] = useState(animate ? 0 : target);
  useEffect(() => {
    if (!animate) { setV(target); return; }
    let raf = 0;
    const t0 = performance.now();
    const dur = 1300;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      setV(target * e);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    setV(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, key, animate]);
  return v;
}

// `placement` : l'accueil affiche la section à deux endroits (téléphone / ordinateur, voir app/gen-end.css) ;
// une seule des deux est visible, l'autre (display: none) ne s'anime pas et ne charge pas ses photos.
export function WhyBricky({ placement = "" }: { placement?: "mobile" | "desktop" | "" }) {
  const { t, locale } = useLocale();
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [calm, setCalm] = useState(false);
  const [word, setWord] = useState(0);
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setCalm(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.25 });
    if (rootRef.current) io.observe(rootRef.current);
    return () => { mq.removeEventListener("change", sync); io.disconnect(); };
  }, []);

  const running = visible && !hover && !paused && !calm;
  const go = (n: number) => setI(((n % N) + N) % N);

  // Titre : mot par mot, en boucle (une vague de trois mots à l'encre qui avance).
  const title = `${t("why.titleStrong")} ${t("why.titleRest")}`;
  // (l'espace insécable garde « à l'aveugle » d'un seul tenant)
  const words = (locale === "zh" ? Array.from(title.replace(/\s+/g, "")) : title.split(/[ \t\n]+/)).filter(Boolean);
  const W = words.length;
  useEffect(() => {
    if (!visible || calm) return;
    const id = window.setInterval(() => setWord((w) => (w + 1) % (W + 5)), 230);
    return () => window.clearInterval(id);
  }, [visible, calm, W]);

  const s = STORIES[i];
  const n = useCountUp(s.value, i, !calm);
  const fmt = (x: number) => {
    const abs = Math.abs(x).toLocaleString(locale === "en" ? "en-GB" : locale === "zh" ? "zh-CN" : "fr-FR", { minimumFractionDigits: s.decimals, maximumFractionDigits: s.decimals });
    const sign = s.sign ? (s.value < 0 ? "−" : "+") : "";
    return sign + abs;
  };
  const unit = s.unit.startsWith("why.") ? t(s.unit) : s.unit;

  return (
    <section ref={rootRef} className={"why" + (placement ? " why-" + placement : "")} aria-labelledby={"why-title" + (placement ? "-" + placement : "")}>
      <div className="ws">
        <div className="ws-copy">
          <h2 id={"why-title" + (placement ? "-" + placement : "")} className="ws-title" aria-label={title}>
            {words.map((w, k) => {
              const lit = calm || (k <= word && k > word - 4) || word >= W + 2;
              return (
                <span key={k} aria-hidden="true" className={`ws-word${lit ? " is-lit" : ""}`}>
                  {w}{locale === "zh" ? "" : " "}
                </span>
              );
            })}
          </h2>
          <p className="ws-sub">{t("why.sub")}</p>
          <a className="ws-cta" href="/demo">
            {t("why.story.link")}
            <svg viewBox="0 0 24 24" aria-hidden="true" {...LINE}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </a>
        </div>

        <div
          className={`ws-card${running ? "" : " is-paused"}`}
          role="region"
          aria-roledescription="carrousel"
          aria-label={t("why.story.label")}
          onPointerEnter={(e) => { if (e.pointerType === "mouse") setHover(true); }}
          onPointerLeave={() => setHover(false)}
          onFocus={() => setHover(true)}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHover(false); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") { e.preventDefault(); go(i + 1); }
            if (e.key === "ArrowLeft") { e.preventDefault(); go(i - 1); }
          }}
        >
          {/* Photos : la sortante se floute et s'efface, l'entrante sort du flou */}
          <div className="ws-media" aria-hidden="true">
            {STORIES.map((st, k) => (
              <img key={st.code} className={`ws-photo${k === i ? " is-on" : ""}`} src={st.img} alt="" loading="lazy" decoding="async" />
            ))}
            <span className="ws-grade" />
          </div>

          <div className="ws-top">
            <span className="ws-type">
              <span className="ws-dot" aria-hidden="true" />
              {t(s.label)}
            </span>
            <span className="ws-actions">
              <span className="ws-pill">{t("why.story.example")}</span>
              <a className="ws-round" href="/demo" aria-label={t("why.story.link")}>
                <svg viewBox="0 0 24 24" aria-hidden="true" {...LINE}><path d="M7 17L17 7M8 7h9v9" /></svg>
              </a>
            </span>
          </div>

          {/* Contenu : rejoué à chaque bien (clé = index) */}
          <div className="ws-body" key={i} aria-live="polite">
            <p className="ws-num">
              <span className="ws-value">{fmt(n)}</span>
              {unit && <span className="ws-unit">{unit}</span>}
              {s.trend !== "none" && (
                <svg className="ws-trend" viewBox="0 0 24 24" aria-hidden="true" {...LINE}>
                  <path d={s.trend === "up" ? "M7 17L17 7M9 7h8v8" : "M7 7l10 10M17 9v8H9"} />
                </svg>
              )}
            </p>
            <p className="ws-caption"><strong>{t(`why.story.${s.code}.caption`)}</strong></p>
            <p className="ws-text">{t(`fan.sub.${s.code}`)} · {t(`why.story.${s.code}.text`)}</p>
          </div>

          {/* Zones de clic : moitié gauche = précédent, moitié droite = suivant */}
          <button type="button" className="ws-tap ws-tap-prev" aria-label={t("why.story.prev")} onClick={() => go(i - 1)} />
          <button type="button" className="ws-tap ws-tap-next" aria-label={t("why.story.next")} onClick={() => go(i + 1)} />

          <div className="ws-bars">
            {STORIES.map((st, k) => (
              <button
                key={st.code}
                type="button"
                className={`ws-bar${k < i ? " is-done" : ""}${k === i ? " is-on" : ""}`}
                aria-label={t("why.story.goto", { title: t(st.label) })}
                aria-current={k === i}
                onClick={() => go(k)}
              >
                <span
                  className="ws-fill"
                  style={k === i ? { animationDuration: `${STORY_MS}ms` } : undefined}
                  onAnimationEnd={k === i ? () => go(i + 1) : undefined}
                />
              </button>
            ))}
            <button
              type="button"
              className="ws-play"
              aria-label={paused ? t("why.story.play") : t("why.story.pause")}
              aria-pressed={paused}
              onClick={() => setPaused((p) => !p)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {paused ? <path d="M8 5v14l11-7z" fill="currentColor" /> : <path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor" />}
              </svg>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
