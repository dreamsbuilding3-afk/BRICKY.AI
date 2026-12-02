"use client";

import { useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { useLocale } from "./LocaleProvider";

// Section « pourquoi Bricky » juste après le hero : un titre qui pose le problème
// (perdre de l'argent sur un bien mal vérifié) puis six colonnes en verre, une par atout.
// Ordinateur : les colonnes sont côte à côte ; celle sous la souris s'ouvre (titre vertical,
// visuel 3D, texte et lien) et la lumière suit le curseur. Téléphone : colonnes empilées,
// on touche une ligne pour l'ouvrir. Clavier : chaque colonne s'ouvre au focus de son titre.

type Col = { id: string; href: string; tint: string; icon: ReactNode; visual: ReactNode };

const ICON = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const COLS: Col[] = [
  {
    id: "price",
    href: "/demo",
    tint: "255, 176, 92",
    icon: <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M4 19V10M10 19V5M16 19v-7M21 19H3" /></svg>,
    visual: <img className="wc-img" src="/img/biens-3d/maison.webp" alt="" loading="lazy" decoding="async" />,
  },
  {
    id: "risk",
    href: "/demo",
    tint: "255, 112, 67",
    icon: <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6l7-3z" /></svg>,
    visual: <img className="wc-img wc-img-shield" src="/img/confiance-bouclier.webp" alt="" loading="lazy" decoding="async" />,
  },
  {
    id: "yield",
    href: "/demo",
    tint: "255, 150, 120",
    icon: <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></svg>,
    visual: <img className="wc-img" src="/img/biens-3d/immeuble.webp" alt="" loading="lazy" decoding="async" />,
  },
  {
    id: "land",
    href: "/demo",
    tint: "255, 196, 120",
    icon: <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3zM9 4v13M15 7v13" /></svg>,
    visual: <img className="wc-img" src="/img/biens-3d/terrain.webp" alt="" loading="lazy" decoding="async" />,
  },
  {
    id: "compare",
    href: "/compare",
    tint: "255, 135, 160",
    icon: <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M8 3v18M16 3v18M3 8h5M16 16h5M3 16h5M16 8h5" /></svg>,
    visual: (
      <span className="wc-pair">
        <img className="wc-img" src="/img/biens-3d/appartement.webp" alt="" loading="lazy" decoding="async" />
        <img className="wc-img" src="/img/biens-3d/villa.webp" alt="" loading="lazy" decoding="async" />
      </span>
    ),
  },
  {
    id: "all",
    href: "/analyze",
    tint: "255, 90, 31",
    icon: <svg viewBox="0 0 24 24" aria-hidden="true" {...ICON}><path d="M12 2.8l2.5 6.1 6.6.5-5 4.3 1.6 6.4L12 16.6l-5.7 3.5 1.6-6.4-5-4.3 6.6-.5z" /></svg>,
    visual: <img className="wc-img wc-img-mascot" src="/mascot-inspector.webp" alt="" loading="lazy" decoding="async" />,
  },
];

export function WhyBricky() {
  const { t } = useLocale();
  const [open, setOpen] = useState(0);

  // Lumière et visuel qui suivent la souris : variables CSS posées sur la colonne, sans re-rendu.
  const track = (e: ReactPointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    el.style.setProperty("--px", (x * 2 - 1).toFixed(3));
    el.style.setProperty("--py", (y * 2 - 1).toFixed(3));
  };
  const rest = (e: ReactPointerEvent<HTMLElement>) => {
    for (const k of ["--px", "--py"]) e.currentTarget.style.setProperty(k, "0");
  };

  return (
    <section className="why" aria-labelledby="why-title">
      <h2 id="why-title" className="why-title">
        <b>{t("why.titleStrong")}</b> {t("why.titleRest")}
      </h2>
      <p className="why-sub">{t("why.sub")}</p>

      <div className="wc">
        {COLS.map((c, i) => {
          const isOpen = open === i;
          return (
            <article
              key={c.id}
              className={`wc-col${isOpen ? " is-open" : ""}`}
              style={{ "--tint": c.tint } as CSSProperties}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") setOpen(i); }}
              onPointerMove={track}
              onPointerLeave={rest}
              onClick={() => setOpen(i)}
            >
              <span className="wc-glow" aria-hidden="true" />
              <button
                type="button"
                className="wc-head"
                aria-expanded={isOpen}
                aria-controls={`wc-body-${c.id}`}
                onFocus={() => setOpen(i)}
              >
                <span className="wc-title">{t(`why.col.${c.id}.title`)}</span>
                <span className="wc-icon">{c.icon}</span>
              </button>
              <div className="wc-visual" aria-hidden="true">{c.visual}</div>
              <div className="wc-body" id={`wc-body-${c.id}`}>
                <p>{t(`why.col.${c.id}.text`)}</p>
                <a className="wc-link" href={c.href}>
                  <span className="wc-link-icon">{c.icon}</span>
                  {t(`why.col.${c.id}.link`)}
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
