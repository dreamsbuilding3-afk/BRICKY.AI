"use client";

import { useState, useEffect, useRef } from "react";
import { useLocale } from "../components/LocaleProvider";
import { WhyBricky } from "../components/WhyBricky";
import { GenDossier } from "../components/GenDossier";
import { EndDemo } from "../components/EndDemo";
import { BrickyIsland } from "../components/BrickyIsland";
import { ReviewsBoard } from "../components/ReviewsBoard";
import { ContainerShowcase } from "../components/ContainerShowcase";
import { SourcesMarquee } from "../components/SourcesMarquee";
import { SignupNudge } from "../components/SignupNudge";
import { MascotPeek } from "../components/MascotPeek";
import { HeroFloaters } from "../components/HeroFloaters";
import { PromoVideo, PromoTagline } from "../components/PromoVideo";
import { HeroTrust, HowItWorks, CompareBricky, HomeFaq } from "../components/HomeExtras";

const CAPABILITY_ROW_1 = [
  { key: "cap.rendement", color: "accent" },
  { key: "cap.cadastre", color: "blue" },
  { key: "cap.risques", color: "green" },
  { key: "cap.comparables", color: "accent" },
  { key: "cap.analyse", color: "blue" },
];

const CAPABILITY_ROW_2 = [
  { key: "cap.dossier", color: "green" },
  { key: "cap.loyer", color: "accent" },
  { key: "cap.scenarios", color: "blue" },
  { key: "cap.checklist", color: "amber" },
  { key: "cap.comparateur", color: "green" },
];


function CapabilityMarquee() {
  const { t } = useLocale();
  return (
    <section className="capability-marquee" aria-hidden="true">
      <div className="capability-marquee-rows">
        <div className="capability-marquee-track">
          {[...CAPABILITY_ROW_1, ...CAPABILITY_ROW_1].map((c, i) => (
            <span className="capability-pill" key={"r1-" + i}>
              <span className={"capability-dot capability-dot-" + c.color} />
              {t(c.key)}
            </span>
          ))}
        </div>
        <div className="capability-marquee-track reverse">
          {[...CAPABILITY_ROW_2, ...CAPABILITY_ROW_2].map((c, i) => (
            <span className="capability-pill" key={"r2-" + i}>
              <span className={"capability-dot capability-dot-" + c.color} />
              {t(c.key)}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { t } = useLocale();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Menu ouvert : Échap ou un appui en dehors de la barre le referme.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    const onPointer = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [menuOpen]);

  return (
    <main className="page">
      <nav ref={navRef} className={"nav nav-has-burger nav-floating nav-glass" + (scrolled ? " nav-floating-scrolled" : "") + (menuOpen ? " nav-menu-open" : "")}>
        <div className="brand"><span className="mark">B</span>Bricky</div>
        <button
          type="button"
          className={"nav-burger" + (menuOpen ? " nav-burger-open" : "")}
          aria-label={menuOpen ? t("nav.menuClose") : t("nav.menuOpen")}
          aria-expanded={menuOpen}
          aria-controls="nav-panel-accueil"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
        <div className="nav-panel" id="nav-panel-accueil">
          <div className="nav-panel-inner">
            <div className={"nav-links" + (menuOpen ? " nav-links-open" : "")}>
              <a className="navlink" href="/demo" onClick={() => setMenuOpen(false)}>{t("nav.demo")}</a>
              <a className="navlink" href="/pricing" onClick={() => setMenuOpen(false)}>{t("nav.pricing")}</a>
              <a className="navlink" href="/blog" onClick={() => setMenuOpen(false)}>{t("nav.blog")}</a>
              <a className="navlink nav-only-desktop" href="/login">{t("nav.login")}</a>
              <a className="nav-cta nav-only-desktop" href="/analyze">{t("nav.cta")}</a>
            </div>
            {/* Langue et thème : SiteTools les range ici. */}
            <div className="nav-tools" />
            <div className="nav-menu-actions">
              <a className="nav-menu-btn nav-menu-btn-light" href="/login" onClick={() => setMenuOpen(false)}>{t("nav.login")}</a>
              <a className="nav-menu-btn nav-menu-btn-accent" href="/analyze" onClick={() => setMenuOpen(false)}>{t("nav.ctaShort")}</a>
            </div>
          </div>
        </div>
      </nav>

      <section className="hero hero-with-island">
        <div className="hero-top">
          <HeroFloaters />
          <span className="eyebrow">{t("hero.eyebrow")}</span>
          <h1>
            {/* Ordinateur : « Analysez n'importe quelle annonce immobilière en 1 clic. » ; mobile : « Collez une annonce. Bricky l'analyse. » */}
            <span className="hl-desktop">{t("hero.headlinePre")}<span className="stroke">{t("hero.headlineStroke")}</span>{t("hero.headlineMid")}<span className="accent">{t("hero.headlineAccent")}</span>{t("hero.headlinePost")}</span>
            <span className="hl-mobile">{t("hero.mHeadlinePre")}<span className="stroke">{t("hero.mHeadlineStroke")}</span>{t("hero.mHeadlineMid")}<span className="accent">{t("hero.mHeadlineAccent")}</span>{t("hero.mHeadlinePost")}</span>
          </h1>
          <p className="sub">
            {t("hero.sub")}
          </p>

          <form className="analyzer" action="/analyze">
            <MascotPeek />
            <input name="url" placeholder={t("hero.inputPlaceholder")} aria-label={t("hero.inputAriaLabel")} />
            <button type="submit">{t("hero.submit")}</button>
          </form>
          {/* Trois repères de confiance (téléphone seulement, voir components/homeExtras.css) */}
          <HeroTrust />
          <div className="proof">{t("hero.proof")}</div>
          <div className="trial-note">{t("hero.trialNote")}</div>
          <a className="trial-note hero-demo-link" href="/demo">{t("hero.demoLink")}</a>
        </div>

        {/* L'île 3D (vitrine) fait maintenant partie du hero, avec ses trois étapes (masquées sur téléphone, voir app/gen-end.css). */}
        <div className="hero-island">
          <div className="island-scene">
            <BrickyIsland
              mode="demo"
              counts={{ villa: 1, appartement: 2, immeuble: 3 }}
              labelOverrides={{ appartement: { one: t("island.kind.penthouse.one"), many: t("island.kind.penthouse.many") } }}
              ariaLabel={t("island.aria")}
            />
            <ol className="island-steps">
              {[1, 2, 3].map((n) => (
                <li key={n} className={"island-step island-step-" + n}>
                  <span className="island-step-n">{n}</span>
                  <span className="island-step-text"><b>{t(`steps.${n}.title`)}</b><small>{t(`island.step.${n}`)}</small></span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* La vidéo Bricky (35 s) et les cartes animées des autres fonctions */}
      <PromoVideo />

      {/* Phrase d'accroche coupée par le schéma animé : sur ordinateur juste sous la vidéo… */}
      <PromoTagline placement="desktop" />

      {/* Bandeaux juste sous l'île : sites lus par Bricky + fonctionnalités */}
      <SourcesMarquee />

      {/* …sur mobile, après le bandeau des sites */}
      <PromoTagline placement="mobile" />

      <CapabilityMarquee />

      {/* La galère / avec Bricky */}
      <CompareBricky />

      {/* « Bricky en 2 minutes », juste avant le dossier */}
      <HowItWorks />

      {/* Téléphone : « Ne signez plus à l'aveugle » ici ; ordinateur : à la place des conteneurs, plus bas */}
      <WhyBricky placement="mobile" />

      <GenDossier />

      <SignupNudge />

      <ReviewsBoard />

      {/* Titres sans animation d'apparition dans cette section (data-no-blur, voir BlurReveal). */}
      <section className="highlight-band" data-no-blur>
        <div className="highlight-intro">
          <span className="eyebrow">{t("highlight1.eyebrow")}</span>
          <h2>{t("highlight1.title")}</h2>
        </div>
        <div className="highlight-grid">
          <div className="highlight-item">
            <div className="highlight-item-top"><span className="highlight-icon">1</span><span className="highlight-tag">{t("highlight1.1.tag")}</span></div>
            <h3>{t("highlight1.1.title")}</h3>
            <p>{t("highlight1.1.desc")}</p>
            <div className="highlight-stat">{t("highlight1.1.stat")}</div>
          </div>
          <div className="highlight-item">
            <div className="highlight-item-top"><span className="highlight-icon">2</span><span className="highlight-tag">{t("highlight1.2.tag")}</span></div>
            <h3>{t("highlight1.2.title")}</h3>
            <p>{t("highlight1.2.desc")}</p>
            <div className="highlight-stat">{t("highlight1.2.stat")}</div>
          </div>
          <div className="highlight-item">
            <div className="highlight-item-top"><span className="highlight-icon">3</span><span className="highlight-tag">{t("highlight1.3.tag")}</span></div>
            <h3>{t("highlight1.3.title")}</h3>
            <p>{t("highlight1.3.desc")}</p>
            <div className="highlight-stat">{t("highlight1.3.stat")}</div>
          </div>
          <div className="highlight-item">
            <div className="highlight-item-top"><span className="highlight-icon">4</span><span className="highlight-tag">{t("highlight1.4.tag")}</span></div>
            <h3>{t("highlight1.4.title")}</h3>
            <p>{t("highlight1.4.desc")}</p>
            <div className="highlight-stat">{t("highlight1.4.stat")}</div>
          </div>
        </div>
      </section>

      {/* Conteneurs : téléphone seulement ; sur ordinateur, « Ne signez plus à l'aveugle » prend leur place */}
      <ContainerShowcase />
      <WhyBricky placement="desktop" />

      <section className="highlight-band highlight-band-trust">
        <div className="highlight-intro">
          <span className="eyebrow">{t("highlight2.eyebrow")}</span>
          <h2>{t("highlight2.title")}</h2>
        </div>
        <div className="highlight-grid">
          {(["1", "2", "3", "4"] as const).map((n) => (
            <div className="highlight-item" key={n}>
              <div className="highlight-item-top"><span className="highlight-icon">{n}</span><span className="highlight-tag">{t(`highlight2.${n}.tag`)}</span></div>
              <h3>{t(`highlight2.${n}.title`)}</h3>
              <p>{t(`highlight2.${n}.desc`)}</p>
              {n === "3" ? (
                <a className="highlight-stat highlight-stat-link" href="/legal/confidentialite">{t("highlight2.3.stat")}</a>
              ) : (
                <div className="highlight-stat">{t(`highlight2.${n}.stat`)}</div>
              )}
            </div>
          ))}
        </div>
      </section>

      <HomeFaq />

      <EndDemo />

      <footer className="footer"><span>{t("footer.tagline")}</span><span className="footer-links"><a href="/legal/mentions-legales">{t("footer.mentions")}</a><a href="/legal/cgu">{t("footer.cgu")}</a><a href="/legal/confidentialite">{t("footer.confidentialite")}</a></span></footer>
    </main>
  );
}
