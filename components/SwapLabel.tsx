"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import "./swapLabel.css";

// Texte de bouton qui change après une action (« Copier » → « Copié ✓ ») :
// les deux textes occupent la même case, le bouton garde sa taille, et on passe
// de l'un à l'autre en fondu flou.
export function SwapLabel({ on, idle, done }: { on: boolean; idle: ReactNode; done: ReactNode }) {
  return (
    <span className="swap-label" data-on={on ? "" : undefined}>
      <span className="swap-idle" aria-hidden={on || undefined}>{idle}</span>
      <span className="swap-done" aria-hidden={!on || undefined}>{done}</span>
    </span>
  );
}

// Confirmation passagère : flash() l'allume, elle s'éteint seule après `ms`.
export function useFlash(ms = 2000): [boolean, () => void, () => void] {
  const [on, setOn] = useState(false);
  const timer = useRef<number>(0);
  const clear = useCallback(() => {
    window.clearTimeout(timer.current);
    setOn(false);
  }, []);
  const flash = useCallback(() => {
    window.clearTimeout(timer.current);
    setOn(true);
    timer.current = window.setTimeout(() => setOn(false), ms);
  }, [ms]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [on, flash, clear];
}
