"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "./LocaleProvider";

/**
 * La vidéo Bricky dans un lecteur arrondi, juste sous l'accueil.
 * Elle démarre sans le son (les navigateurs l'exigent) ; « Activer le son » la relance depuis le début, avec le son.
 * Elle ne se lit que lorsqu'elle est à l'écran.
 */
export function PromoVideo() {
  const { t } = useLocale();
  const wrap = useRef<HTMLElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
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
  // Activer le son : on repart du début pour entendre toute la bande-son.
  const soundOn = () => {
    const v = vid.current;
    if (!v) return;
    v.muted = false;
    setMuted(false);
    v.currentTime = 0;
    userPaused.current = false;
    v.play().catch(() => {});
  };
  const toggleMute = () => {
    const v = vid.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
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
          {muted && (
            <button type="button" className="pv-sound" onClick={soundOn}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" /><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              {t("pv.soundOn")}
            </button>
          )}
          <div className="pv-ctrl">
            <button type="button" onClick={toggle} aria-label={paused ? t("pv.play") : t("pv.pause")}>
              {paused ? (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" /></svg>
              )}
            </button>
            {!muted && (
              <button type="button" onClick={toggleMute} aria-label={t("pv.mute")}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" /><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              </button>
            )}
            <button type="button" onClick={full} aria-label={t("pv.full")}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
          <span className="pv-progress" aria-hidden="true"><span ref={bar} /></span>
        </div>

      </div>
    </section>
  );
}
