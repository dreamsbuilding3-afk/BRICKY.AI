"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "../../lib/supabase/client";

type Plan = {
  plan_code: string;
  name: string;
  monthly_analysis_quota: number | null;
  lifetime_analysis_quota: number | null;
  can_download_pdf: boolean;
  can_use_financing_simulator: boolean;
  can_share_link: boolean;
  can_compare_properties: boolean;
  can_set_alerts: boolean;
  can_download_full_pdf?: boolean;
  can_suggest_offer?: boolean;
  can_use_visit_mode?: boolean;
};

const ONE_TIME: Record<string, Plan> = {
  unite: { plan_code: "unite", name: "Analyse à l'unité", monthly_analysis_quota: null, lifetime_analysis_quota: 1, can_download_pdf: true, can_use_financing_simulator: false, can_share_link: false, can_compare_properties: false, can_set_alerts: false },
  pack: { plan_code: "pack", name: "Pack 3 analyses", monthly_analysis_quota: null, lifetime_analysis_quota: 3, can_download_pdf: true, can_use_financing_simulator: false, can_share_link: false, can_compare_properties: false, can_set_alerts: false },
};

// Confettis en forme de briques (couleurs des conteneurs de l'accueil).
const BRICKS = Array.from({ length: 22 }, (_, i) => ({
  x: ((i * 37) % 100) - 50,
  d: (i % 7) * 0.09,
  r: (i * 53) % 360,
  c: ["#ff5a1f", "#2347d6", "#ffc533", "#16a085", "#1d1d1f", "#6cb8ff"][i % 6],
}));


// Icônes au trait (pas d'emoji : rendu net et cohérent sur tous les appareils).
const ICONS: Record<string, string> = {
  search: "M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14zM20 20l-4-4",
  pdf: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4",
  compare: "M12 4v16M5 8l-3 6h6zM19 8l-3 6h6zM5 8h14",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0",
  bank: "M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18",
  share: "M18 8a3 3 0 1 0-3-3M6 15a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4",
};
function Icon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

type Perk = { icon: string; title: string; fun: string };

// « Ce que tu viens de débloquer » façon tableau d'enquête : pièces à conviction
// épinglées, reliées par des fils rouges, tamponnées « Débloqué ».
function PerksBoard({ perks }: { perks: Perk[] }) {
  const boardRef = useRef<HTMLDivElement>(null);
  const pinRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [lines, setLines] = useState<string[]>([]);
  const [pins, setPins] = useState<{ x: number; y: number }[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const measure = () => {
      const base = board.getBoundingClientRect();
      const pts = pinRefs.current.slice(0, perks.length).map((p) => {
        if (!p) return { x: 0, y: 0 };
        const r = p.getBoundingClientRect();
        return { x: r.left + r.width / 2 - base.left, y: r.top + r.height / 2 - base.top };
      });
      // fils entre voisines de rangée, plus des liens verticaux (jamais en travers du texte)
      const cols = window.innerWidth <= 860 ? 1 : 3;
      const pairs: [number, number][] = [];
      pts.forEach((_, i) => {
        if (cols > 1 && i % cols !== cols - 1 && i + 1 < pts.length) pairs.push([i, i + 1]);
        if (i + cols < pts.length && (cols === 1 || i % cols !== 0)) pairs.push([i, i + cols]);
      });
      setSize({ w: base.width, h: base.height });
      setPins(pts);
      setLines(
        pairs.map(([a, b]) => {
          const p = pts[a], q = pts[b];
          const sag = Math.min(22, Math.hypot(q.x - p.x, q.y - p.y) * 0.06);
          return `M${p.x.toFixed(1)},${p.y.toFixed(1)} Q${((p.x + q.x) / 2).toFixed(1)},${((p.y + q.y) / 2 + sag).toFixed(1)} ${q.x.toFixed(1)},${q.y.toFixed(1)}`;
        }),
      );
    };
    measure();
    // les fiches arrivent en glissant : on remesure une fois l'animation finie
    const t = window.setTimeout(measure, 1900);
    const ro = new ResizeObserver(measure);
    ro.observe(board);
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(t);
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [perks.length]);

  return (
    <section className="ty-perks" aria-labelledby="ty-perks-title">
      <h2 id="ty-perks-title">Ce que tu viens de débloquer</h2>
      <div className="ty-board" ref={boardRef}>
        <span className="ty-board-word" aria-hidden="true">DÉBLOQUÉ</span>
        <svg className="ty-strings" width={size.w} height={size.h} viewBox={`0 0 ${size.w || 1} ${size.h || 1}`} aria-hidden="true">
          {lines.map((d, i) => <path key={i} d={d} pathLength={1} style={{ animationDelay: `${1.1 + i * 0.12}s` }} />)}
        </svg>
        <svg className="ty-pins" width={size.w} height={size.h} viewBox={`0 0 ${size.w || 1} ${size.h || 1}`} aria-hidden="true">
          <defs>
            <radialGradient id="ty-pin-g" cx="35%" cy="30%" r="75%">
              <stop offset="0" stopColor="#ff9a90" />
              <stop offset=".4" stopColor="#e2372d" />
              <stop offset="1" stopColor="#9e1611" />
            </radialGradient>
          </defs>
          {pins.map((p, i) => (
            <g key={i} className="ty-pin-dot" style={{ animationDelay: `${0.9 + i * 0.1}s` }}>
              <ellipse cx={p.x + 2} cy={p.y + 5} rx={6} ry={3} fill="rgba(60,10,0,.28)" />
              <circle cx={p.x} cy={p.y} r={7.5} fill="url(#ty-pin-g)" />
            </g>
          ))}
        </svg>
        {perks.map((p, i) => (
          <article key={p.title} className={`ty-perk ty-perk-${i % 6}`} style={{ ["--i" as string]: i }}>
            <span className="ty-pin" ref={(el) => { pinRefs.current[i] = el; }} aria-hidden="true" />
            <div className="ty-perk-top">
              <span className="ty-perk-file">Pièce n°{String(i + 1).padStart(2, "0")}</span>
              <span className="ty-stamp">Débloqué</span>
            </div>
            <div className="ty-perk-main">
              <span className="ty-perk-icon" aria-hidden="true"><Icon name={p.icon} /></span>
              <div>
                <b>{p.title}</b>
                <small>{p.fun}</small>
              </div>
            </div>
          </article>
        ))}
      </div>
      <p className="ty-help">Une question, un souci ? <a href="/contact?sujet=autre">Écris-nous</a>, un humain te répond (la mascotte ne sait pas encore taper).</p>
    </section>
  );
}

export default function MerciPage() {
  return <Suspense fallback={null}><Merci /></Suspense>;
}

// Page de remerciement après paiement : la mascotte inspecteur, les accès débloqués, la suite.
function Merci() {
  const code = useSearchParams().get("plan") || "pro";
  const [plan, setPlan] = useState<Plan | null>(ONE_TIME[code] ?? null);
  const [name, setName] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      const n = (u?.user_metadata?.full_name || u?.user_metadata?.name || u?.email?.split("@")[0] || "") as string;
      setName(n.split(/[\s._-]/)[0] ?? "");
    });
    if (ONE_TIME[code]) return;
    supabase
      .from("subscription_plans")
      .select("*")
      .eq("plan_code", code)
      .maybeSingle()
      .then(({ data }) => data && setPlan(data as Plan));
  }, [code]);

  const quota = plan?.monthly_analysis_quota
    ? `${plan.monthly_analysis_quota} analyses par mois`
    : plan?.lifetime_analysis_quota
      ? `${plan.lifetime_analysis_quota} analyses`
      : "Des analyses à volonté";

  const perks = plan
    ? [
        { on: true, icon: "search", title: quota, fun: "De quoi inspecter tout le quartier (et celui d'à côté)." },
        { on: plan.can_download_full_pdf ?? plan.can_download_pdf, icon: "pdf", title: plan.can_download_full_pdf === false ? "PDF synthèse" : "Dossier PDF complet", fun: "Imprime-le, encadre-le, montre-le à ton banquier." },
        { on: !!plan.can_suggest_offer, icon: "compare", title: "Prix à proposer", fun: "L'offre d'ouverture et les arguments, prêts à envoyer." },
        { on: !!plan.can_use_visit_mode, icon: "bell", title: "Mode visite", fun: "La checklist dans la poche, les photos au bon endroit." },
        { on: plan.can_compare_properties, icon: "compare", title: "Comparateur de biens", fun: "Fini le duel d'onglets à 2 h du matin." },
        { on: plan.can_set_alerts, icon: "bell", title: "Alertes marché", fun: "Bricky fait le guet pendant que tu dors." },
        { on: plan.can_use_financing_simulator, icon: "bank", title: "Simulateur de financement", fun: "On parle taux, sans le banquier qui baille." },
        { on: plan.can_share_link, icon: "share", title: "Partage d'analyse", fun: "Envoie-la à ton associé. Ou à ta mère, elle sera fière." },
      ].filter((p) => p.on)
    : [];

  return (
    <main className="page ty-page">
      <section className="ty-hero">
        <div className="ty-confetti" aria-hidden="true">
          {BRICKS.map((b, i) => (
            <i key={i} style={{ ["--x" as string]: `${b.x}vw`, ["--d" as string]: `${b.d}s`, ["--r" as string]: `${b.r}deg`, background: b.c }} />
          ))}
        </div>

        <div className="ty-stage" aria-hidden="true">
          <div className="ty-mascot">
            <img src="/mascot-inspector.webp" alt="" width={441} height={560} />
            <span className="ty-lid ty-lid-l" />
            <span className="ty-lid ty-lid-r" />
            <span className="ty-glint" />
          </div>
          <span className="ty-shadow" />
          <span className="ty-bubble">Dossier validé&nbsp;✓</span>
        </div>

        <div className="ty-copy">
          <span className="ty-badge"><span className="ty-check">✓</span>Paiement confirmé</span>
          <h1>
            Bienvenue dans l'équipe{name ? `, ${name}` : ""}.
            <em>Le chapeau d'inspecteur est à toi.</em>
          </h1>
          <p>
            {plan ? <>Ton offre <b>{plan.name}</b> est active.</> : "Ton offre est active."} Ton reçu arrive par e-mail.
            À partir de maintenant, plus aucune annonce n'a de secret pour toi.
          </p>
          <div className="ty-ctas">
            <a className="ty-cta" href="/analyze">Lancer une analyse<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5" /></svg></a>
            <a className="ty-ghost" href="/espace">Mon espace</a>
          </div>
        </div>
      </section>

      <PerksBoard perks={perks} />
    </main>
  );
}
