"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "./LocaleProvider";

/**
 * La vidéo Bricky dans un lecteur arrondi, juste sous l'accueil.
 * Elle démarre sans le son (les navigateurs l'exigent) ; le premier « Activer le son » la relance depuis le début.
 * Commandes simples : lecture/pause, son, plein écran (petits boutons ronds, léger relief).
 * Elle ne se lit que lorsqu'elle est à l'écran.
 */
export function PromoVideo() {
  const { t } = useLocale();
  const wrap = useRef<HTMLElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [started, setStarted] = useState(false); // le son a déjà été activé une fois
  const userPaused = useRef(false);

  // Lecture seulement à l'écran ; reprend en revenant, sauf si on a mis pause soi-même.
  useEffect(() => {
    const v = vid.current;
    const el = wrap.current;
    if (!v || !el || !("IntersectionObserver" in window)) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(
      ([e]) => {
        el.classList.toggle("anim-off", !e.isIntersecting);
        if (e.isIntersecting && !userPaused.current && !reduce) v.play().catch(() => setPaused(true));
        else if (!e.isIntersecting) v.pause();
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    if (reduce) { userPaused.current = true; setPaused(true); }
    return () => io.disconnect();
  }, []);

  // Barre de progression fluide.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const v = vid.current;
      if (v && bar.current && v.duration) bar.current.style.transform = `scaleX(${v.currentTime / v.duration})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const toggle = () => {
    const v = vid.current;
    if (!v) return;
    if (v.paused) { userPaused.current = false; v.play().catch(() => {}); }
    else { userPaused.current = true; v.pause(); }
  };

  // Son : la première fois qu'on l'active, la vidéo repart du début.
  const toggleMute = () => {
    const v = vid.current;
    if (!v) return;
    if (!muted) { v.muted = true; setMuted(true); return; }
    v.muted = false;
    setMuted(false);
    if (!started) {
      setStarted(true);
      v.currentTime = 0;
      userPaused.current = false;
      v.play().catch(() => {});
    }
  };

  const full = () => {
    const v = vid.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!v) return;
    if (v.requestFullscreen) v.requestFullscreen().catch(() => {});
    else v.webkitEnterFullscreen?.();
  };


  return (
    <section ref={wrap} className="pv" aria-label={t("pv.label")}>
      <div className="pv-stage">
        <div className="pv-glow" aria-hidden="true" />
        <div className={"pv-player" + (paused ? " is-paused" : "")}>
          <video
            ref={vid}
            muted={muted}
            loop
            playsInline
            preload="metadata"
            poster="/video/bricky-promo-poster.webp"
            onPlay={() => setPaused(false)}
            onPause={() => setPaused(true)}
            onClick={toggle}
          >
            <source src="/video/bricky-promo-540.mp4" type="video/mp4" media="(max-width: 700px)" />
            <source src="/video/bricky-promo.mp4" type="video/mp4" />
          </video>
          <span className="pv-badge"><i aria-hidden="true" />{t("pv.badge")}</span>

          {/* commandes simples : lecture / pause, son, plein écran */}
          <div className="pv-ctrl pv-ctrl-l">
            <button type="button" className="pv-btn" onClick={toggle} aria-label={paused ? t("pv.play") : t("pv.pause")}>
              {paused ? (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5.5" width="3.6" height="13" rx="1.2" fill="currentColor" /><rect x="13.9" y="5.5" width="3.6" height="13" rx="1.2" fill="currentColor" /></svg>
              )}
            </button>
            <button
              type="button"
              className={"pv-btn" + (started ? "" : " pv-btn-cta")}
              onClick={toggleMute}
              aria-pressed={started ? !muted : undefined}
              aria-label={started ? (muted ? t("pv.unmute") : t("pv.mute")) : t("pv.soundOn")}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3.5 9.5h3.5L11.5 5.5v13L7 14.5H3.5z" fill="currentColor" />
                {muted ? (
                  <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                ) : (
                  <>
                    <path d="M14.8 9.2a4 4 0 0 1 0 5.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <path d="M17.4 6.8a7.4 7.4 0 0 1 0 10.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </>
                )}
              </svg>
              {!started && <b>{t("pv.soundOn")}</b>}
            </button>
          </div>
          <div className="pv-ctrl pv-ctrl-r">
            <button type="button" className="pv-btn" onClick={full} aria-label={t("pv.full")}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
          <span className="pv-progress" aria-hidden="true"><span ref={bar} /></span>
        </div>
      </div>
    </section>
  );
}

/**
 * La phrase d’accroche, coupée en deux par un petit schéma animé. Sur ordinateur elle suit
 * directement la vidéo ; sur mobile elle vient après le bandeau des sites (deux exemplaires,
 * un seul affiché selon l’écran).
 * Schéma : sources -> bien -> verdict.
 */
export function PromoTagline({ placement }: { placement: "desktop" | "mobile" }) {
  const { t } = useLocale();
  return (
    <section className={"pv-tag-section pv-tag-" + placement}>
      {/* La phrase est coupée en deux par un petit schéma animé : les sources éparpillées
          convergent vers le bien (petite maison 3D), qui en ressort avec un verdict. Ça aère la lecture. */}
      <div className="pv-tagline">
        <p className="pv-tag-line">{t("pv.tag1")}</p>
        <div className="pv-flow" aria-hidden="true">
          <div className="pv-flow-src">
            {["DVF", "Cadastre", "Géorisques", "PLU"].map((s, i) => (
              <span key={s} className="pv-flow-chip" style={{ ["--i" as string]: i }}><i />{s}</span>
            ))}
          </div>
          <svg className="pv-flow-in" viewBox="0 0 100 100" preserveAspectRatio="none">
            {[12.5, 37.5, 62.5, 87.5].map((y, i) => (
              <g key={y} style={{ ["--i" as string]: i }}>
                <path className="pv-flow-rail" d={`M0 ${y} C 55 ${y}, 45 50, 100 50`} pathLength={100} />
                <path className="pv-flow-dot" d={`M0 ${y} C 55 ${y}, 45 50, 100 50`} pathLength={100} />
              </g>
            ))}
          </svg>
          <span className="pv-flow-core"><img src="/img/biens-3d/maison.webp" alt="" width={330} height={272} loading="lazy" decoding="async" /></span>
          <svg className="pv-flow-out" viewBox="0 0 100 10" preserveAspectRatio="none">
            <path className="pv-flow-rail" d="M0 5 H100" pathLength={100} />
            <path className="pv-flow-dot pv-flow-dot-out" d="M0 5 H100" pathLength={100} />
          </svg>
          <span className="pv-flow-verdict"><i /><b>{t("pv.flowVerdict")}</b><small>{t("pv.flowScore")}</small></span>
        </div>
        <p className="pv-tag-line">{t("pv.tag2Pre")}<span className="pv-tag-accent">{t("pv.tagAccent")}</span>{t("pv.tagPost")}</p>
      </div>
    </section>
  );
}
