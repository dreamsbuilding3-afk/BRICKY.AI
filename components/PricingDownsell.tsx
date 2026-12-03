"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "./LocaleProvider";
import { track } from "../lib/track";
import "./pricingDownsell.css";

// Offre de repli (« downsell ») de la page Tarifs : quand quelqu'un s'apprête à partir sans
// avoir choisi de forfait, une fenêtre lui propose le Pack 3 analyses (12 €, paiement unique).
//
// Déclencheurs (un seul affichage) :
// - ordinateur : la souris sort de la page par le haut (vers les onglets ou la barre d'adresse) ;
// - partout : clic sur un lien qui quitte la page Tarifs, sauf vers le paiement ou le contact
//   (« Non merci » mène alors à la page demandée) ;
// - téléphone : remontée rapide de la page après l'avoir parcourue.
// Jamais : si un forfait a déjà été cliqué pendant la visite, si la personne a un abonnement
// payant (enabled = false), ou si la fenêtre a déjà été vue dans les 7 derniers jours.
// Pas de compte à rebours ni de fausse rareté : le pack est un produit normal, au prix normal.

const SEEN_KEY = "bricky_downsell_pack_vu";
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const MIN_STAY_MS = 6000; // pas de fenêtre dans les premières secondes de la visite
const PACK_HREF = "/checkout?plan=pack&source=downsell";

function seenRecently() {
  try {
    const at = Number(localStorage.getItem(SEEN_KEY));
    return Number.isFinite(at) && at > 0 && Date.now() - at < COOLDOWN_MS;
  } catch {
    return false;
  }
}
function markSeen() {
  try { localStorage.setItem(SEEN_KEY, String(Date.now())); } catch { /* navigation privée : tant pis */ }
}

export function PricingDownsell({ enabled }: { enabled: boolean }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const done = useRef(false); // déjà montrée, ou forfait cliqué : plus jamais pendant la visite
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!enabled || seenRecently()) return;
    const start = Date.now();
    const stayedLongEnough = () => Date.now() - start >= MIN_STAY_MS;

    const show = (href: string | null, trigger: "exit" | "link" | "scroll") => {
      if (done.current) return false;
      done.current = true;
      markSeen();
      track("downsell_shown", { trigger });
      restoreFocus.current = document.activeElement as HTMLElement | null;
      setPendingHref(href);
      setOpen(true);
      return true;
    };

    // 1. Ordinateur : la souris quitte la page par le haut.
    const onMouseOut = (e: MouseEvent) => {
      if (e.relatedTarget || e.clientY > 4 || !stayedLongEnough()) return;
      show(null, "exit");
    };

    // 2. Clic sur un lien qui quitte la page Tarifs.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || dialogRef.current?.contains(a)) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      // Choisir un forfait, prendre le pack ou contacter l'équipe : la personne avance, pas de fenêtre.
      if (url.pathname.startsWith("/checkout") || url.pathname.startsWith("/contact")) { done.current = true; return; }
      if (url.pathname === location.pathname) return; // ancre ou changement d'onglet mensuel/annuel
      if (show(url.pathname + url.search + url.hash, "link")) e.preventDefault();
    };

    // 3. Téléphone : remontée rapide après avoir parcouru au moins un tiers de la page.
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let deepest = 0;
    const onScroll = () => {
      const y = window.scrollY;
      const now = performance.now();
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      deepest = Math.max(deepest, y / max);
      const speed = (lastY - y) / Math.max(1, now - lastT); // px/ms vers le haut
      if (coarse && deepest > 0.33 && speed > 2.2 && lastY - y > 80 && stayedLongEnough()) show(null, "scroll");
      lastY = y;
      lastT = now;
    };

    document.addEventListener("mouseout", onMouseOut);
    document.addEventListener("click", onClick, true);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("mouseout", onMouseOut);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("scroll", onScroll);
    };
  }, [enabled]);

  // Fenêtre ouverte : page figée, Échap pour fermer, focus gardé dans la fenêtre.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    const first = dialogRef.current?.querySelector<HTMLElement>(".pd-cta");
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); close(false, "escape"); return; }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"));
      if (items.length === 0) return;
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      root.style.overflow = prevOverflow;
    };
    // close lit pendingHref, posé dans le même rendu que open.
  }, [open]);

  function close(continueToPending: boolean, how: "non_merci" | "escape" | "close" | "backdrop") {
    track("downsell_dismissed", { how });
    setOpen(false);
    if (continueToPending && pendingHref) {
      window.location.assign(pendingHref);
      return;
    }
    restoreFocus.current?.focus?.();
  }

  if (!open) return null;

  return (
    <div className="pd-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) close(false, "backdrop"); }}>
      <div ref={dialogRef} className="pd-dialog" role="dialog" aria-modal="true" aria-labelledby="pd-title" aria-describedby="pd-text">
        <button type="button" className="pd-close" aria-label={t("downsell.close")} onClick={() => close(false, "close")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>

        <div className="pd-hero" aria-hidden="true">
          <span className="pd-glow" />
          <img className="pd-mascot" src="/mascot-inspector.webp" alt="" decoding="async" />
          <span className="pd-price">
            <b>{t("pricing.pack.price")}</b>
            <small>{t("downsell.unit")}</small>
          </span>
        </div>

        <div className="pd-body">
          <span className="pd-eyebrow">{t("downsell.eyebrow")}</span>
          <h2 id="pd-title" className="pd-title">{t("downsell.title")}</h2>
          <p id="pd-text" className="pd-text">{t("downsell.text")}</p>
          <ul className="pd-list">
            {(["b1", "b2", "b3"] as const).map((k) => (
              <li key={k}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                {t(`downsell.${k}`)}
              </li>
            ))}
          </ul>
          <a className="pd-cta" href={PACK_HREF} onClick={() => track("pack_click", { from: "downsell" })}>{t("downsell.cta")}</a>
          <button type="button" className="pd-dismiss" onClick={() => close(true, "non_merci")}>{t("downsell.dismiss")}</button>
        </div>
      </div>
    </div>
  );
}
