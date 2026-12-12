"use client";

import { useEffect, useRef, useState } from "react";
import type { IslandCounts, IslandHandle, IslandKind } from "../lib/islandScene";
import type { LoopHandle } from "../lib/islandLoopPlayer";
import { useLocale } from "./LocaleProvider";

const KINDS: IslandKind[] = ["appartement", "immeuble", "maison", "villa", "commerce", "terrain"];
const STORAGE_KEY = "bricky_island_counts_v1";
// Téléphone, île de l'utilisateur : copie de la dernière image dessinée, affichée tout de suite à la
// visite suivante pendant que la 3D se prépare (même île, même angle, même thème, même taille).
const SNAP_CACHE = "bricky-island-snap-v1";
function snapKey(countsKey: string, stage: HTMLElement) {
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5).toFixed(2);
  return `/__island-snap/${countsKey}/${dark ? "d" : "l"}/${stage.clientWidth}x${stage.clientHeight}@${dpr}`;
}
async function readSnap(key: string): Promise<Blob | null> {
  try {
    if (!("caches" in window)) return null;
    const res = await (await caches.open(SNAP_CACHE)).match(key);
    return res ? await res.blob() : null;
  } catch {
    return null;
  }
}
async function storeSnap(key: string, blob: Blob) {
  try {
    if (!("caches" in window)) return;
    const cache = await caches.open(SNAP_CACHE);
    // une seule copie gardée : la plus récente
    for (const req of await cache.keys()) await cache.delete(req);
    await cache.put(key, new Response(blob, { headers: { "Content-Type": blob.type } }));
  } catch {
    // stockage indisponible : l'île s'affiche simplement un peu plus tard
  }
}
// Sur téléphone, la 3D en continu faisait ramer le défilement. La vitrine de l'accueil
// (biens d'exemple, toujours les mêmes) y est une boucle vidéo enregistrée depuis la scène
// elle-même (lib/islandLoopPlayer.ts), précédée de sa première image en image fixe ;
// l'île d'un utilisateur reste en 3D mais n'est dessinée qu'une fois, nette, à la résolution
// de l'écran (lite) : aucune animation 3D en continu, elle tourne au doigt et flotte en CSS.
const STATIC_QUERY = "(max-width: 720px)";
// Position des badges sur l'image fixe (en % du cadre 400×430), relevée lors de la capture.
const STILL_BADGES: Partial<Record<IslandKind, { x: number; y: number }>> = {
  appartement: { x: 32.6, y: 21.0 },
  immeuble: { x: 75.1, y: 21.6 },
  villa: { x: 60.7, y: 39.7 },
};

type Props = {
  counts: IslandCounts;
  mode: "demo" | "user";
  /** Libellés propres à la vitrine (ex. « Penthouses » au lieu d'« Appartements »). */
  labelOverrides?: Partial<Record<IslandKind, { one: string; many: string }>>;
  className?: string;
  ariaLabel: string;
};

function readSaved(): IslandCounts | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as IslandCounts) : null;
  } catch {
    return null;
  }
}

function save(counts: IslandCounts) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(counts));
  } catch {
    // stockage indisponible : l'île s'affiche quand même, sans mise en avant des nouveautés
  }
}

// Île flottante 3D : chargée seulement à l'approche de l'écran, mise en pause hors
// écran, image fixe si l'utilisateur préfère réduire les animations.
export function BrickyIsland({ counts, mode, labelOverrides, className, ariaLabel }: Props) {
  const { t } = useLocale();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const stillRef = useRef<HTMLDivElement>(null);
  const loopRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [snap, setSnap] = useState<string | null>(null);
  const countsKey = KINDS.map((k) => counts[k] ?? 0).join(",");

  // Téléphone, île de l'utilisateur : la copie de la dernière visite s'affiche immédiatement.
  useEffect(() => {
    if (mode !== "user" || !window.matchMedia(STATIC_QUERY).matches) return;
    const stage = wrapRef.current;
    if (!stage) return;
    let url: string | null = null;
    let cancelled = false;
    void readSnap(snapKey(countsKey, stage)).then((blob) => {
      if (!blob || cancelled) return;
      url = URL.createObjectURL(blob);
      setSnap(url);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
      setSnap(null);
    };
  }, [countsKey, mode]);

  // Téléphone, vitrine : boucle vidéo (image fixe si mouvement réduit ou économie de données).
  useEffect(() => {
    if (mode !== "demo" || !window.matchMedia(STATIC_QUERY).matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const stage = wrapRef.current;
    const frame = stillRef.current;
    const canvas = loopRef.current;
    if (!stage || !frame || !canvas) return;
    let handle: LoopHandle | null = null;
    let disposed = false;
    let loading = false;
    let visible = false;
    const isDark = () => document.documentElement.getAttribute("data-theme") === "dark";
    const sync = () => handle?.setActive(visible && !document.hidden);

    // Rien ne se charge pendant l'écran de briques du premier chargement.
    let held = false;
    try {
      held = document.documentElement.dataset.splash === "on";
    } catch {
      held = false;
    }
    const start = async () => {
      if (held || loading || disposed) return;
      loading = true;
      try {
        const mod = await import("../lib/islandLoopPlayer");
        if (disposed) return;
        handle = mod.createLoop({ stage, frame, canvas, dark: isDark() });
        sync();
      } catch {
        // l'image fixe reste affichée
      }
    };
    let near = false;
    const release = () => {
      held = false;
      if (near) void start();
    };
    const fallbackTimer = held ? window.setTimeout(release, 3500) : 0;
    if (held) window.addEventListener("bricky:splash-done", release, { once: true });
    // Préparée un peu avant d'arriver à l'écran, lue seulement quand elle est visible.
    const early = new IntersectionObserver((entries) => {
      near = entries.some((e) => e.isIntersecting);
      if (near) void start();
    }, { rootMargin: "600px 0px" });
    early.observe(stage);
    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      sync();
    });
    io.observe(stage);
    document.addEventListener("visibilitychange", sync);
    const mo = new MutationObserver(() => handle?.setDark(isDark()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    return () => {
      disposed = true;
      window.removeEventListener("bricky:splash-done", release);
      window.clearTimeout(fallbackTimer);
      early.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", sync);
      handle?.dispose();
      handle = null;
    };
  }, [mode]);

  useEffect(() => {
    const lite = window.matchMedia(STATIC_QUERY).matches;
    if (lite && mode === "demo") return; // boucle vidéo (effet ci-dessus), pas de 3D
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const overlay = overlayRef.current;
    if (!wrap || !canvas || !overlay) return;
    let handle: IslandHandle | null = null;
    let disposed = false;
    let visible = false;
    let loading = false;

    const labels = Object.fromEntries(
      KINDS.map((k) => [k, labelOverrides?.[k] ?? { one: t(`island.kind.${k}.one`), many: t(`island.kind.${k}.many`) }]),
    ) as Record<IslandKind, { one: string; many: string }>;

    let fresh: IslandKind[] = [];
    if (mode === "user") {
      const prev = readSaved();
      if (prev) fresh = KINDS.filter((k) => (counts[k] ?? 0) > (prev[k] ?? 0));
      save(counts);
    }

    const isDark = () => document.documentElement.getAttribute("data-theme") === "dark";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Pendant l'écran de briques du premier chargement, la préparation de l'île (lourde) figerait
    // la page : l'écran durerait plus longtemps et l'apparition des titres saccaderait. On attend
    // donc la fin de l'écran, plus le temps que les titres de l'accueil apparaissent.
    let held = false;
    let wanted = false;
    try {
      held = document.documentElement.dataset.splash === "on" || sessionStorage.getItem("bricky_splash_shown_v1") !== "1";
    } catch {
      held = false;
    }
    let releaseTimer = 0;
    const release = () => {
      if (!held) return;
      held = false;
      if (wanted) void start();
    };
    const onSplashDone = () => { releaseTimer = window.setTimeout(release, 800); };
    const fallbackTimer = held ? window.setTimeout(release, 3500) : 0;
    if (held) window.addEventListener("bricky:splash-done", onSplashDone, { once: true });

    async function start() {
      if (held) { wanted = true; return; }
      if (loading || handle) return;
      loading = true;
      try {
        const mod = await import("../lib/islandScene");
        if (disposed || !canvas || !overlay) return;
        const h = await mod.createIsland(canvas, overlay, {
          counts,
          mode,
          dark: isDark(),
          reducedMotion: reduced,
          compact: !lite && window.innerWidth < 720,
          lite,
          fresh,
          labels,
          // copie de l'image pour la prochaine visite (téléphone, île de l'utilisateur)
          onFirstFrame:
            lite && mode === "user"
              ? () => {
                  if (!wrap) return;
                  const key = snapKey(countsKey, wrap);
                  canvas.toBlob((b) => { if (b) void storeSnap(key, b); }, "image/webp", 0.9);
                }
              : undefined,
        });
        if (disposed) {
          h.dispose();
          return;
        }
        handle = h;
        setReady(true);
        handle.setActive(visible && !document.hidden);
      } catch {
        setFailed(true);
      }
    }

    // L'île se prépare à l'avance, par petites tâches, dès que la page est au repos :
    // quand on arrive dessus elle est déjà prête et s'affiche immédiatement.
    const hasIdle = "requestIdleCallback" in window; // absent de Safari
    const idleId = hasIdle ? window.requestIdleCallback(() => start(), { timeout: 1500 }) : window.setTimeout(start, 600);
    // Filet de sécurité : si l'on défile très vite, on démarre bien avant que l'île soit à l'écran.
    const early = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) start();
    }, { rootMargin: "1500px 0px" });
    early.observe(wrap);
    // L'animation (et le calcul image par image) ne tourne que lorsque l'île est réellement visible.
    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible) start();
      handle?.setActive(visible && !document.hidden);
    });
    io.observe(wrap);

    const onVisibility = () => handle?.setActive(visible && !document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    const mo = new MutationObserver(() => handle?.setDark(isDark()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    return () => {
      disposed = true;
      window.removeEventListener("bricky:splash-done", onSplashDone);
      window.clearTimeout(releaseTimer);
      window.clearTimeout(fallbackTimer);
      if (hasIdle) window.cancelIdleCallback(idleId);
      else window.clearTimeout(idleId);
      early.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      handle?.dispose();
      handle = null;
    };
    // countsKey résume `counts` ; les libellés ne changent qu'avec la langue.
  }, [countsKey, mode, t]);

  return (
    <div ref={wrapRef} className={"island-stage island-stage-" + mode + (ready ? " is-ready" : "") + (snap ? " has-snap" : "") + (className ? " " + className : "")} role="img" aria-label={ariaLabel}>
      {snap && <img className="island-snap" src={snap} alt="" aria-hidden="true" />}
      {mode === "demo" && (
        <div ref={stillRef} className="island-still" aria-hidden="true">
          {(["light", "dark"] as const).map((th) => (
            <img
              key={th}
              className={"island-still-img island-still-" + th}
              src={`/img/ile/ile-${th}-800.webp`}
              width={400}
              height={430}
              alt=""
              loading="lazy"
              decoding="async"
            />
          ))}
          <canvas ref={loopRef} className="island-loop" />
          {KINDS.filter((k) => (counts[k] ?? 0) > 0 && STILL_BADGES[k]).map((k) => (
            <span key={k} className="island-badge" data-kind={k} style={{ left: `${STILL_BADGES[k]!.x}%`, top: `${STILL_BADGES[k]!.y}%` }}>
              <b>×{counts[k]}</b>
              <span>{(counts[k] ?? 0) > 1 ? (labelOverrides?.[k]?.many ?? t(`island.kind.${k}.many`)) : (labelOverrides?.[k]?.one ?? t(`island.kind.${k}.one`))}</span>
            </span>
          ))}
        </div>
      )}
      {failed ? (
        <div className="island-fallback">
          {KINDS.filter((k) => (counts[k] ?? 0) > 0).map((k) => (
            <span key={k} className="island-badge">
              <b>×{counts[k]}</b>
              <span>{(labelOverrides?.[k] ?? { many: t(`island.kind.${k}.many`) }).many}</span>
            </span>
          ))}
        </div>
      ) : (
        <>
          <canvas ref={canvasRef} className="island-canvas" />
          <div ref={overlayRef} className="island-overlay" aria-hidden="true" />
          <span className="island-hint" aria-hidden="true">{t("island.hint")}</span>
        </>
      )}
    </div>
  );
}
