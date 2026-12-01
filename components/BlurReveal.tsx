"use client";

import { useEffect } from "react";

// Tous les titres du site apparaissent en douceur (fondu, flou → net, légère montée)
// à chaque fois qu'ils entrent à l'écran. Étiquettes et phrases ne bougent pas.
// L'état est porté par l'attribut data-bx (et non une classe, que React réécrit) :
//   wait = caché, en attente d'être vu · in = révélé (rejoue à chaque retour à l'écran) · skip = jamais animé.
// Les h1/h2 sont cachés dès le premier affichage par le CSS (html[data-bx="on"]),
// posé par le script de démarrage de app/layout.tsx : pas de flash avant l'animation.
// Tous les titres : balises de titre, plus les titres de carte qui n'en sont pas
// (choix « Acheter / Louer » de l'analyse, nom des biens dans Mes biens).
const TITLES = "h1, h2, h3, h4, h5, h6, .mode-title, .bc-title-row > b";
const EXCLUDE = "svg, button, input, textarea, select, nav, [contenteditable], [data-no-blur], .splash-overlay";
const DURATION = 700;
// Même apparition que Datatreat : le titre monte un peu, passe de flou à net et apparaît en fondu.
const KEYFRAMES: Keyframe[] = [
  { opacity: 0, filter: "blur(10px)", translate: "0 14px", scale: "1 1.05" },
  { opacity: 1, filter: "blur(0px)", translate: "0 0", scale: "1 1" },
];

export function BlurReveal() {
  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.bx !== "on" || !("IntersectionObserver" in window)) {
      delete root.dataset.bx;
      return;
    }
    (window as unknown as { __bxReady?: boolean }).__bxReady = true;

    let queue: Element[] = [];
    let flushTimer = 0;
    const splashOn = () => root.dataset.splash === "on";

    const reveal = (el: Element, delay: number) => {
      const h = el as HTMLElement;
      h.dataset.bx = "in";
      h.style.transformOrigin = "50% 100%";
      const anim = h.animate(KEYFRAMES, { duration: DURATION, delay, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" });
      anim.onfinish = () => h.style.removeProperty("transform-origin");
    };

    // Les titres qui entrent ensemble apparaissent en cascade, dans l'ordre de la page.
    const flush = () => {
      flushTimer = 0;
      if (splashOn()) return;
      const batch = Array.from(new Set(queue)).filter((el) => el.isConnected);
      queue = [];
      // Un titre ressorti de l'écran avant son tour reste caché jusqu'à son retour.
      const ready = batch.filter((el) => (el as HTMLElement).dataset.bx === "wait");
      ready.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      ready.forEach((el, i) => reveal(el, Math.min(i, 6) * 70));
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting || (e.target as HTMLElement).dataset.bx !== "wait") continue;
          queue.push(e.target);
        }
        if (queue.length && !flushTimer) flushTimer = window.setTimeout(flush, 30);
      },
      { rootMargin: "0px 0px -6% 0px" },
    );

    // L'apparition rejoue à chaque passage : un titre complètement sorti de l'écran se cache
    // de nouveau (sans qu'on le voie disparaître), et réapparaît quand il revient au défilement.
    const ioOut = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const h = e.target as HTMLElement;
        if (e.isIntersecting || h.dataset.bx !== "in") continue;
        h.getAnimations().forEach((a) => a.cancel());
        h.style.removeProperty("transform-origin");
        h.dataset.bx = "wait";
      }
    });

    const consider = (el: Element) => {
      const h = el as HTMLElement;
      if (h.dataset.bx) return;
      // Un parent déjà animé floute aussi ce titre : inutile de l'animer deux fois.
      const parent = el.parentElement?.closest('[data-bx="wait"], [data-bx="in"]');
      if (parent || el.closest(EXCLUDE)) {
        h.dataset.bx = "skip";
        return;
      }
      h.dataset.bx = "wait";
      io.observe(el);
      ioOut.observe(el);
    };

    const scan = (from: Element) => {
      if (from.nodeType !== 1) return;
      if (from.matches(TITLES)) consider(from);
      from.querySelectorAll(TITLES).forEach(consider);
    };

    scan(document.body);

    // Pages et fenêtres qui se remplissent après coup (navigation, données, modales).
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        r.addedNodes.forEach((n) => n.nodeType === 1 && scan(n as Element));
        r.removedNodes.forEach((n) => {
          if (n.nodeType !== 1) return;
          const el = n as Element;
          const gone = [el, ...Array.from(el.querySelectorAll("[data-bx]"))];
          for (const c of gone) { io.unobserve(c); ioOut.unobserve(c); }
        });
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    const onSplashDone = () => { if (queue.length && !flushTimer) flushTimer = window.setTimeout(flush, 30); };
    window.addEventListener("bricky:splash-done", onSplashDone);

    return () => {
      io.disconnect();
      ioOut.disconnect();
      mo.disconnect();
      window.removeEventListener("bricky:splash-done", onSplashDone);
      if (flushTimer) clearTimeout(flushTimer);
    };
  }, []);

  return null;
}
