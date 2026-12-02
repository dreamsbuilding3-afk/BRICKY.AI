"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { useLocale } from "./LocaleProvider";

// Section « pourquoi Bricky » juste après le hero : un titre qui pose le problème
// (perdre de l'argent sur un bien mal vérifié) puis un carrousel de cartes en 3D, une par atout.
// La carte de face est grande ; les autres sont rangées derrière, inclinées, comme un paquet.
// Souris : la carte de face s'incline vers le curseur et son reflet le suit. On change de carte
// avec les flèches, les points, un clic sur une carte de côté, le glissé au doigt ou le clavier.
// Couleurs : orange (la marque), blanc nacré et graphite, en alternance.

type Tone = "orange" | "pearl" | "dark";
type Card = { id: string; href: string; tone: Tone; icon: ReactNode; visual: ReactNode };

const ICON = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const CARDS: Card[] = [
  {
    id: "price",
    href: "/demo",
    tone: "orange",
    icon: <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M4 19V10M10 19V5M16 19v-7M21 19H3" /></svg>,
    visual: <img className="wk-img" src="/img/biens-3d/maison.webp" alt="" loading="lazy" decoding="async" />,
  },
  {
    id: "risk",
    href: "/demo",
    tone: "dark",
    icon: <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6l7-3z" /></svg>,
    visual: <img className="wk-img wk-img-shield" src="/img/confiance-bouclier.webp" alt="" loading="lazy" decoding="async" />,
  },
  {
    id: "yield",
    href: "/demo",
    tone: "pearl",
    icon: <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></svg>,
    visual: <img className="wk-img" src="/img/biens-3d/immeuble.webp" alt="" loading="lazy" decoding="async" />,
  },
  {
    id: "land",
    href: "/demo",
    tone: "orange",
    icon: <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3zM9 4v13M15 7v13" /></svg>,
    visual: <img className="wk-img" src="/img/biens-3d/terrain.webp" alt="" loading="lazy" decoding="async" />,
  },
  {
    id: "compare",
    href: "/compare",
    tone: "dark",
    icon: <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M8 3v18M16 3v18M3 8h5M16 16h5M3 16h5M16 8h5" /></svg>,
    visual: (
      <span className="wk-pair">
        <img className="wk-img" src="/img/biens-3d/appartement.webp" alt="" loading="lazy" decoding="async" />
        <img className="wk-img" src="/img/biens-3d/villa.webp" alt="" loading="lazy" decoding="async" />
      </span>
    ),
  },
  {
    id: "all",
    href: "/analyze",
    tone: "pearl",
    icon: <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M12 2.8l2.5 6.1 6.6.5-5 4.3 1.6 6.4L12 16.6l-5.7 3.5 1.6-6.4-5-4.3 6.6-.5z" /></svg>,
    visual: <img className="wk-img wk-img-mascot" src="/mascot-inspector.webp" alt="" loading="lazy" decoding="async" />,
  },
];

const N = CARDS.length;
const pad = (n: number) => String(n).padStart(2, "0");

export function WhyBricky() {
  const { t } = useLocale();
  const [active, setActive] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; id: number } | null>(null);

  const go = (i: number) => setActive(((i % N) + N) % N);

  // Inclinaison de la carte de face et reflet qui suivent la souris (variables CSS, sans re-rendu).
  const tilt = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !stageRef.current) return;
    const r = stageRef.current.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    const y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    const s = stageRef.current.style;
    s.setProperty("--tx", x.toFixed(3));
    s.setProperty("--ty", y.toFixed(3));
  };
  const untilt = () => {
    const s = stageRef.current?.style;
    s?.setProperty("--tx", "0");
    s?.setProperty("--ty", "0");
  };

  // Glissé au doigt (ou à la souris) : plus de 40 px change de carte.
  const down = (e: ReactPointerEvent<HTMLDivElement>) => { drag.current = { x: e.clientX, id: e.pointerId }; };
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1));
  };
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(active + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(active - 1); }
  };

  const card = CARDS[active];
  const title = (c: Card) => t(`why.col.${c.id}.title`);

  return (
    <section className="why" aria-labelledby="why-title">
      <h2 id="why-title" className="why-title">
        <b>{t("why.titleStrong")}</b> {t("why.titleRest")}
      </h2>
      <p className="why-sub">{t("why.sub")}</p>

      <div className="wk" role="region" aria-roledescription="carrousel" aria-label={t("why.carousel.label")}>
        <div
          ref={stageRef}
          className="wk-stage"
          tabIndex={0}
          onKeyDown={keys}
          onPointerMove={tilt}
          onPointerLeave={untilt}
          onPointerDown={down}
          onPointerUp={up}
          onPointerCancel={() => { drag.current = null; }}
        >
          <span className="wk-floor" aria-hidden="true" />
          {CARDS.map((c, i) => {
            // Décalage circulaire par rapport à la carte de face : -3 … +3.
            let o = i - active;
            if (o > N / 2) o -= N;
            if (o < -N / 2) o += N;
            const abs = Math.abs(o);
            const isFront = o === 0;
            return (
              <article
                key={c.id}
                className={`wk-card wk-${c.tone}${isFront ? " is-front" : ""}`}
                style={{ "--o": o, "--abs": abs, zIndex: 10 - abs, opacity: abs > 2 ? 0 : 1 } as CSSProperties}
                role="group"
                aria-roledescription="diapositive"
                aria-label={t("why.carousel.slide", { n: i + 1, total: N, title: title(c) })}
                aria-hidden={!isFront}
                onClick={() => { if (!isFront) go(i); }}
              >
                <div className="wk-face">
                  <div className="wk-top">
                    <span className="wk-brand"><span className="wk-mark">B</span>Bricky</span>
                    <span className="wk-chip">{c.icon}</span>
                  </div>
                  <div className="wk-visual" aria-hidden="true">{c.visual}</div>
                  <div className="wk-bottom">
                    <strong className="wk-name">{title(c)}</strong>
                    <span className="wk-num">{pad(i + 1)} / {pad(N)}</span>
                  </div>
                  <span className="wk-sheen" aria-hidden="true" />
                </div>
              </article>
            );
          })}
          <button type="button" className="wk-arrow wk-prev" aria-label={t("why.carousel.prev")} onClick={() => go(active - 1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M15 6l-6 6 6 6" /></svg>
          </button>
          <button type="button" className="wk-arrow wk-next" aria-label={t("why.carousel.next")} onClick={() => go(active + 1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>

        <div className="wk-caption" aria-live="polite">
          <p>{t(`why.col.${card.id}.text`)}</p>
          <a className="wk-link" href={card.href}>
            {t(`why.col.${card.id}.link`)}
            <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </a>
        </div>
        <div className="wk-dots">
          {CARDS.map((c, i) => (
            <button
              key={c.id}
              type="button"
              className={`wk-dot${i === active ? " is-on" : ""}`}
              aria-label={t("why.carousel.goto", { title: title(c) })}
              aria-current={i === active}
              onClick={() => go(i)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
