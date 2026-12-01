"use client";

import { useEffect } from "react";

// Les grands textes du site (titres h1/h2 et tout texte de 22 px ou plus) apparaissent
// flous puis deviennent nets quand ils entrent à l'écran. Les petits textes ne bougent pas.
// L'état est porté par l'attribut data-bx (et non une classe, que React réécrit) :
//   wait = caché et flou, en attente d'être vu · in = révélé · skip = jamais animé.
// Les h1/h2 sont cachés dès le premier affichage par le CSS (html[data-bx="on"]),
// posé par le script de démarrage de app/layout.tsx : pas de flash net → flou → net.
const MIN_SIZE = 22;
const EXCLUDE = "svg, button, input, textarea, select, nav, [contenteditable], [data-no-blur], .splash-overlay";
// Le texte devient opaque vite mais reste flou plus longtemps : c'est le flou qu'on voit se dissiper.
const KEYFRAMES: Keyframe[] = [
  { opacity: 0, filter: "blur(16px)" },
  { opacity: 1, filter: "blur(8px)", offset: 0.35 },
  { opacity: 1, filter: "blur(0px)" },
];

function hasOwnText(el: Element) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3 && n.textContent && n.textContent.trim()) return true;
  }
  return false;
}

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
      (el as HTMLElement).dataset.bx = "in";
      el.animate(KEYFRAMES, { duration: 1100, delay, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" });
    };

    // Les textes qui entrent ensemble apparaissent en cascade, dans l'ordre de la page.
    const flush = () => {
      flushTimer = 0;
      if (splashOn()) return;
      const batch = queue.filter((el) => el.isConnected);
      queue = [];
      batch.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      batch.forEach((el, i) => reveal(el, Math.min(i, 6) * 80));
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.unobserve(e.target);
          queue.push(e.target);
        }
        if (queue.length && !flushTimer) flushTimer = window.setTimeout(flush, 30);
      },
      { rootMargin: "0px 0px -6% 0px" },
    );

    const consider = (el: Element) => {
      const h = el as HTMLElement;
      if (h.dataset.bx) return;
      const isTitle = el.tagName === "H1" || el.tagName === "H2";
      if (!isTitle && !hasOwnText(el)) return;
      // Un parent déjà animé floute aussi ce texte : inutile de l'animer deux fois.
      const parent = el.parentElement?.closest('[data-bx="wait"], [data-bx="in"]');
      if (parent || el.closest(EXCLUDE)) {
        if (isTitle) h.dataset.bx = "skip";
        return;
      }
      if (!isTitle && parseFloat(getComputedStyle(el).fontSize) < MIN_SIZE) return;
      h.dataset.bx = "wait";
      io.observe(el);
    };

    const scan = (from: Element) => {
      if (from.nodeType !== 1) return;
      consider(from);
      from.querySelectorAll("*").forEach(consider);
    };

    scan(document.body);

    // Pages et fenêtres qui se remplissent après coup (navigation, données, modales).
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        r.addedNodes.forEach((n) => n.nodeType === 1 && scan(n as Element));
        r.removedNodes.forEach((n) => {
          if (n.nodeType !== 1) return;
          const el = n as Element;
          if ((el as HTMLElement).dataset?.bx === "wait") io.unobserve(el);
          el.querySelectorAll('[data-bx="wait"]').forEach((c) => io.unobserve(c));
        });
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    const onSplashDone = () => { if (queue.length && !flushTimer) flushTimer = window.setTimeout(flush, 30); };
    window.addEventListener("bricky:splash-done", onSplashDone);

    return () => {
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("bricky:splash-done", onSplashDone);
      if (flushTimer) clearTimeout(flushTimer);
    };
  }, []);

  return null;
}
