"use client";

import { useEffect } from "react";

// Les titres du site (h1, h2, et h3 de 20 px ou plus) apparaissent en traînées de lumière
// quand ils entrent à l'écran. Étiquettes, phrases et petits titres ne bougent pas.
// L'état est porté par l'attribut data-bx (et non une classe, que React réécrit) :
//   wait = caché, en attente d'être vu · in = révélé · skip = jamais animé.
// Les h1/h2 sont cachés dès le premier affichage par le CSS (html[data-bx="on"]),
// posé par le script de démarrage de app/layout.tsx : pas de flash avant l'animation.
const TITLES = "h1, h2, h3";
const H3_MIN_SIZE = 20;
const EXCLUDE = "svg, button, input, textarea, select, nav, [contenteditable], [data-no-blur], .splash-overlay";
const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1900;
const GLOW = "#ff6a35"; // orange Bricky (--accent)

// Effet « traînées de lumière » (comme une affiche en pose longue) : le titre arrive dans de
// longues traînées verticales orange, granuleuses, qui se fondent en dégradé vers le haut et le
// bas, puis se resserrent dans les lettres jusqu'à un texte parfaitement net.
// Un filtre SVG par titre animé, retiré à la fin : rien ne reste appliqué au texte au repos.
function makeFilter(defs: SVGDefsElement, id: string) {
  const f = document.createElementNS(SVG_NS, "filter");
  f.id = id;
  f.setAttribute("color-interpolation-filters", "sRGB");
  f.innerHTML = `
    <feGaussianBlur in="SourceGraphic" stdDeviation="0 90" result="streak"/>
    <feFlood flood-color="${GLOW}" result="tint"/>
    <feComposite in="tint" in2="streak" operator="in" result="tinted"/>
    <feComponentTransfer in="tinted" result="glow"><feFuncA type="linear" slope="4"/></feComponentTransfer>
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" stitchTiles="stitch" result="noise"/>
    <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.4 -0.55" result="grain"/>
    <feComposite in="glow" in2="grain" operator="in" result="grainyGlow"/>
    <feGaussianBlur in="SourceGraphic" stdDeviation="0 24" result="text"/>
    <feMerge><feMergeNode in="grainyGlow"/><feMergeNode in="text"/></feMerge>`;
  defs.appendChild(f);
  const [streakBlur, , , glowAlpha, , , , textBlur] = Array.from(f.children);
  return { f, streakBlur, glowA: glowAlpha.firstElementChild as Element, textBlur };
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

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.position = "absolute";
    svg.style.pointerEvents = "none";
    const defs = document.createElementNS(SVG_NS, "defs");
    svg.appendChild(defs);
    document.body.appendChild(svg);
    let uid = 0;

    const reveal = (el: Element, delay: number) => {
      const h = el as HTMLElement;
      h.dataset.bx = "in";
      const id = `bx-streak-${++uid}`;
      const { f, streakBlur, glowA, textBlur } = makeFilter(defs, id);
      const size = parseFloat(getComputedStyle(h).fontSize) || 40;
      const reach = Math.min(220, size * 2.6); // longueur des traînées, à l'échelle du titre
      // Zone du filtre assez haute pour que les traînées se fondent sans être coupées net.
      const box = h.getBoundingClientRect();
      const padY = ((reach * 3.2) / Math.max(1, box.height)) * 100;
      f.setAttribute("x", "-8%");
      f.setAttribute("width", "116%");
      f.setAttribute("y", `-${padY.toFixed(1)}%`);
      f.setAttribute("height", `${(100 + 2 * padY).toFixed(1)}%`);
      const frame = (t: number) => {
        const e = 1 - Math.pow(1 - t, 2); // ralentit à l'arrivée
        streakBlur.setAttribute("stdDeviation", `0 ${(reach * (1 - e) + 0.01).toFixed(2)}`);
        textBlur.setAttribute("stdDeviation", `0 ${(size * 0.4 * Math.pow(1 - t, 2.2)).toFixed(2)}`);
        glowA.setAttribute("slope", (6 * Math.pow(1 - t, 1.2)).toFixed(3));
      };
      frame(0);
      h.style.filter = `url(#${id})`;
      h.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1 }], { duration: DURATION, delay, easing: "linear", fill: "backwards" });
      const start = performance.now() + delay;
      const tick = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - start) / DURATION));
        frame(t);
        if (t < 1) requestAnimationFrame(tick);
        else { h.style.removeProperty("filter"); f.remove(); }
      };
      requestAnimationFrame(tick);
    };

    // Les titres qui entrent ensemble apparaissent en cascade, dans l'ordre de la page.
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
      // Un parent déjà animé floute aussi ce titre : inutile de l'animer deux fois.
      const parent = el.parentElement?.closest('[data-bx="wait"], [data-bx="in"]');
      const tooSmall = el.tagName === "H3" && parseFloat(getComputedStyle(el).fontSize) < H3_MIN_SIZE;
      if (parent || tooSmall || el.closest(EXCLUDE)) {
        h.dataset.bx = "skip";
        return;
      }
      h.dataset.bx = "wait";
      io.observe(el);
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
      svg.remove();
    };
  }, []);

  return null;
}
