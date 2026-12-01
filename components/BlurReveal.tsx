"use client";

import { useEffect } from "react";

// Les titres du site (h1, h2, et h3 de 20 px ou plus) apparaissent en nuage de grains
// quand ils entrent à l'écran. Étiquettes, phrases et petits titres ne bougent pas.
// L'état est porté par l'attribut data-bx (et non une classe, que React réécrit) :
//   wait = caché, en attente d'être vu · in = révélé · skip = jamais animé.
// Les h1/h2 sont cachés dès le premier affichage par le CSS (html[data-bx="on"]),
// posé par le script de démarrage de app/layout.tsx : pas de flash avant l'animation.
const TITLES = "h1, h2, h3";
const H3_MIN_SIZE = 20;
const EXCLUDE = "svg, button, input, textarea, select, nav, [contenteditable], [data-no-blur], .splash-overlay";
const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 900;

// Effet « grain » (comme une affiche imprimée en trame) : le titre arrive en nuage de grains
// de sa propre couleur, qui se resserrent en moins d'une seconde jusqu'à des lettres nettes.
// Un filtre SVG par titre animé, retiré à la fin : rien ne reste appliqué au texte au repos.
function makeFilter(defs: SVGDefsElement, id: string) {
  const f = document.createElementNS(SVG_NS, "filter");
  f.id = id;
  f.setAttribute("color-interpolation-filters", "sRGB");
  f.innerHTML = `
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="3" result="noise"/>
    <feGaussianBlur in="SourceGraphic" stdDeviation="0" result="soft"/>
    <feDisplacementMap in="soft" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G" result="grain"/>
    <feComponentTransfer in="grain"><feFuncA type="linear" slope="1.6" intercept="-0.08"/></feComponentTransfer>`;
  defs.appendChild(f);
  const [, blur, disp] = Array.from(f.children);
  return { f, blur, disp };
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
      const id = `bx-grain-${++uid}`;
      const { f, blur, disp } = makeFilter(defs, id);
      const size = parseFloat(getComputedStyle(h).fontSize) || 40;
      const spread = Math.min(260, size * 4); // dispersion des grains, à l'échelle du titre
      const soft = Math.min(28, size * 0.32);
      // Zone du filtre assez grande pour que les grains ne soient pas coupés net.
      const box = h.getBoundingClientRect();
      const pad = spread * 0.35 + soft * 3;
      const px = (pad / Math.max(1, box.width)) * 100;
      const py = (pad / Math.max(1, box.height)) * 100;
      f.setAttribute("x", `-${px.toFixed(1)}%`);
      f.setAttribute("width", `${(100 + 2 * px).toFixed(1)}%`);
      f.setAttribute("y", `-${py.toFixed(1)}%`);
      f.setAttribute("height", `${(100 + 2 * py).toFixed(1)}%`);
      const frame = (t: number) => {
        const k = Math.pow(1 - t, 1.7); // se resserre vite puis se pose en douceur
        disp.setAttribute("scale", (spread * k).toFixed(2));
        blur.setAttribute("stdDeviation", (soft * k).toFixed(2));
      };
      frame(0);
      h.style.filter = `url(#${id})`;
      h.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1 }], { duration: DURATION, delay, easing: "linear", fill: "backwards" });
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
