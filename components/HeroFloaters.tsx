"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "./LocaleProvider";
import "./heroFloaters.css";

// Cartes en verre dépoli autour du titre de l'accueil (bureau uniquement, voir heroFloaters.css).
// À l'ouverture, elles sortent de derrière le titre puis se posent à leur place ; on peut ensuite
// les attraper à la souris (ou au doigt sur tablette) et les déplacer : elles gardent leur
// apparence et continuent de flotter là où on les lâche.

const HERO_FLOAT_ITEMS = [
  { key: "floaters.rendement", top: "6%", left: "13vw", n: 1, color: "accent" },
  { key: "floaters.marche", top: "56%", left: "8vw", n: 2, color: "green" },
  { key: "floaters.risques", top: "4%", right: "12vw", n: 3, color: "amber" },
  { key: "floaters.dossier", top: "58%", right: "9vw", n: 4, color: "blue" },
];

export function HeroFloaters() {
  const { t } = useLocale();
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"wait" | "enter" | "done">("wait");

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let reduce = false;
    try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch {}
    if (reduce || window.innerWidth <= 1100) { setPhase("done"); return; }

    const start = () => {
      const title = root.parentElement?.querySelector("h1");
      if (!title) { setPhase("done"); return; }
      const tr = title.getBoundingClientRect();
      const cx = tr.left + tr.width / 2;
      const cy = tr.top + tr.height / 2;
      root.querySelectorAll<HTMLElement>(".hero-float-slot").forEach((slot) => {
        const r = slot.getBoundingClientRect();
        slot.style.setProperty("--fx", `${Math.round(cx - (r.left + r.width / 2))}px`);
        slot.style.setProperty("--fy", `${Math.round(cy - (r.top + r.height / 2))}px`);
      });
      setPhase("enter");
    };

    // L'écran de démarrage s'affiche si la session ne l'a pas encore vu.
    let splashOn = document.documentElement.dataset.splash === "on";
    try { splashOn = splashOn || sessionStorage.getItem("bricky_splash_shown_v1") !== "1"; } catch { splashOn = true; }
    let fallback: number | undefined;
    if (splashOn) {
      window.addEventListener("bricky:splash-done", start, { once: true });
      fallback = window.setTimeout(start, 3000);
    } else {
      start();
    }
    return () => { window.removeEventListener("bricky:splash-done", start); window.clearTimeout(fallback); };
  }, []);

  // Glisser-déposer : le décalage s'ajoute à la place d'origine (propriété translate),
  // l'animation de flottement de la carte continue pendant et après le déplacement.
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const slot = e.currentTarget;
    const startX = e.clientX;
    const startY = e.clientY;
    const baseX = parseFloat(slot.dataset.dx || "0");
    const baseY = parseFloat(slot.dataset.dy || "0");
    slot.setPointerCapture(e.pointerId);
    slot.classList.add("is-dragging");
    e.preventDefault();

    const move = (ev: PointerEvent) => {
      const dx = baseX + ev.clientX - startX;
      const dy = baseY + ev.clientY - startY;
      slot.dataset.dx = String(dx);
      slot.dataset.dy = String(dy);
      slot.style.translate = `${dx}px ${dy}px`;
    };
    const up = (ev: PointerEvent) => {
      slot.classList.remove("is-dragging");
      try { slot.releasePointerCapture(ev.pointerId); } catch {}
      slot.removeEventListener("pointermove", move);
      slot.removeEventListener("pointerup", up);
      slot.removeEventListener("pointercancel", up);
    };
    slot.addEventListener("pointermove", move);
    slot.addEventListener("pointerup", up);
    slot.addEventListener("pointercancel", up);
  }

  return (
    <div ref={ref} className={`hero-floaters hero-floaters-${phase}`} aria-hidden="true">
      {HERO_FLOAT_ITEMS.map((item, i) => (
        <div
          key={item.key}
          className="hero-float-slot"
          style={{ top: item.top, left: item.left, right: item.right, ["--i" as string]: i }}
          onPointerDown={onPointerDown}
          onAnimationEnd={i === HERO_FLOAT_ITEMS.length - 1 ? (e) => { if (e.target === e.currentTarget && e.animationName === "heroFloatEnter") setPhase("done"); } : undefined}
        >
          <div className={`hero-float hero-float-${item.n} hero-float-${item.color}`}>
            <span className="hero-float-shine" />
            <span className="hero-float-dot" />
            {t(item.key)}
          </div>
        </div>
      ))}
    </div>
  );
}
