"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useLocale } from "./LocaleProvider";

/**
 * La vidéo Bricky dans un lecteur arrondi, juste sous l'accueil.
 * Elle démarre sans le son (les navigateurs l'exigent) ; le premier « Activer le son » la relance depuis le début.
 * Commandes en verre : interrupteur ON/OFF pour lecture/pause, glissière de volume, plein écran.
 * Elle ne se lit que lorsqu'elle est à l'écran.
 */
export function PromoVideo() {
  const { t } = useLocale();
  const wrap = useRef<HTMLElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [vol, setVol] = useState(0.7);
  const [started, setStarted] = useState(false); // le son a déjà été activé une fois
  const userPaused = useRef(false);
  const drag = useRef<{ x: number; moved: boolean; onIcon: boolean } | null>(null);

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

  // Volume : 0 = muet. La première fois que le son s'allume, la vidéo repart du début.
  const applyVolume = (x: number) => {
    const v = vid.current;
    if (!v) return;
    const nv = Math.min(1, Math.max(0, x));
    v.volume = nv;
    setVol(nv);
    const m = nv === 0;
    v.muted = m;
    setMuted(m);
    if (!m && !started) {
      setStarted(true);
      v.currentTime = 0;
      userPaused.current = false;
      v.play().catch(() => {});
    }
  };
  const toggleMute = () => {
    const v = vid.current;
    if (!v) return;
    if (muted) applyVolume(vol > 0.04 ? vol : 0.7);
    else { v.muted = true; setMuted(true); }
  };
  const fromPointer = (clientX: number) => {
    const el = track.current;
    if (!el) return vol;
    const r = el.getBoundingClientRect();
    return (clientX - r.left - 6) / (r.width - 12);
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    const el = track.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    const r = el.getBoundingClientRect();
    drag.current = { x: e.clientX, moved: false, onIcon: e.clientX - r.left < r.height * 1.05 };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.abs(e.clientX - d.x) < 4) return;
    d.moved = true;
    applyVolume(fromPointer(e.clientX));
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved) return;
    // L'icône coupe / remet le son ; avant la première activation, tout le bouton active le son.
    if (!started || d.onIcon) toggleMute();
    else applyVolume(fromPointer(e.clientX));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const cur = muted ? 0 : vol;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); applyVolume(cur + 0.05); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); applyVolume(cur - 0.05); }
    else if (e.key === "Home") { e.preventDefault(); applyVolume(0); }
    else if (e.key === "End") { e.preventDefault(); applyVolume(1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleMute(); }
  };

  const full = () => {
    const v = vid.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!v) return;
    if (v.requestFullscreen) v.requestFullscreen().catch(() => {});
    else v.webkitEnterFullscreen?.();
  };

  const level = muted ? 0 : Math.round(vol * 100);
  const playing = !paused;

  return (
    <section ref={wrap} className="pv" aria-label={t("pv.label")}>
      <div className="pv-stage">
        <div className="pv-glow" aria-hidden="true" />
        <div className={"pv-player" + (paused ? " is-paused" : "") + (started ? "" : " is-silent")}>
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

          {/* lecture / pause : interrupteur en verre */}
          <div className="pv-ctrl pv-ctrl-l">
            <button
              type="button"
              role="switch"
              aria-checked={playing}
              aria-label={t("pv.playSwitch")}
              className={"pv-switch" + (playing ? " is-on" : "")}
              onClick={toggle}
            >
              <span className="pv-sw-lbl pv-sw-on" aria-hidden="true">ON</span>
              <span className="pv-sw-lbl pv-sw-off" aria-hidden="true">OFF</span>
              <span className="pv-sw-knob" aria-hidden="true">
                <span className="pv-sw-dots">{Array.from({ length: 15 }, (_, i) => <i key={i} />)}</span>
                <span className="pv-sw-cap" />
              </span>
            </button>
          </div>

          {/* volume (glissière en verre) + plein écran */}
          <div className="pv-ctrl pv-ctrl-r">
            <div
              ref={track}
              className={"pv-vol" + (started ? "" : " is-cta")}
              role="slider"
              tabIndex={0}
              aria-label={started ? t("pv.volume") : t("pv.soundOn")}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={level}
              aria-valuetext={muted ? t("pv.muted") : `${level} %`}
              style={{ ["--v" as string]: started ? (muted ? 0 : vol) : 1 }}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={() => (drag.current = null)}
              onKeyDown={onKey}
            >
              <span className="pv-vol-fill" aria-hidden="true">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3.5 9.5h3.5L11.5 5.5v13L7 14.5H3.5z" fill="currentColor" />
                  {muted ? (
                    <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  ) : (
                    <>
                      <path d="M14.8 9.2a4 4 0 0 1 0 5.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      {vol > 0.5 && <path d="M17.4 6.8a7.4 7.4 0 0 1 0 10.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
                    </>
                  )}
                </svg>
                <b>{started ? level : t("pv.soundOn")}</b>
                <span className="pv-vol-shine" />
              </span>
            </div>
            <button type="button" className="pv-full" onClick={full} aria-label={t("pv.full")}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
          <span className="pv-progress" aria-hidden="true"><span ref={bar} /></span>
        </div>
      </div>
    </section>
  );
}
