"use client";

import { useLocale } from "./LocaleProvider";

// Section « pourquoi Bricky » juste après le hero : un titre qui pose le problème
// (perdre de l'argent sur un bien mal vérifié) puis trois blocs animés sans cadre
// avec les visuels 3D de Bricky. Les animations s'arrêtent hors écran (PauseOffscreen)
// et pour les personnes qui ont demandé moins de mouvement.
// Légende en trois voix : début en gras (police des titres), mot clé en serif italique orange,
// le reste en texte courant. Petite taille : ça met en valeur sans prendre de place.
function Caption({ t, k }: { t: (key: string) => string; k: string }) {
  return (
    <p className="why-caption">
      <strong>{t(`why.${k}.cap.lead`)}</strong>
      {t(`why.${k}.cap.mid`)}
      <em>{t(`why.${k}.cap.em`)}</em>
      {t(`why.${k}.cap.end`)}
    </p>
  );
}

export function WhyBricky() {
  const { t } = useLocale();

  return (
    <section className="why" aria-labelledby="why-title">
      <h2 id="why-title" className="why-title">
        <b>{t("why.titleStrong")}</b> {t("why.titleRest")}
      </h2>
      <p className="why-sub">{t("why.sub")}</p>

      <div className="why-grid">
        {/* Carte 1 : le prix */}
        <article className="why-card why-card-price">
          <span className="why-chip">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
            {t("why.price.chip")}
          </span>
          <div className="why-visual" aria-hidden="true">
            <span className="why-glow" />
            <img className="why-float why-house" src="/img/biens-3d/maison.webp" alt="" loading="lazy" decoding="async" />
            <span className="why-tag why-tag-1">€/m²</span>
            <span className="why-tag why-tag-2">DVF</span>
            <span className="why-tag why-tag-3">{t("why.price.tag")}</span>
          </div>
          <Caption t={t} k="price" />
        </article>

        {/* Carte 2 : les risques */}
        <article className="why-card why-card-risk">
          <span className="why-chip">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6l7-3z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /></svg>
            {t("why.risk.chip")}
          </span>
          <div className="why-visual" aria-hidden="true">
            <span className="why-ring" />
            <span className="why-ring why-ring-2" />
            <img className="why-float why-shield" src="/img/confiance-bouclier.webp" alt="" loading="lazy" decoding="async" />
            <span className="why-pill why-pill-1">{t("why.risk.p1")}</span>
            <span className="why-pill why-pill-2">{t("why.risk.p2")}</span>
            <span className="why-pill why-pill-3">{t("why.risk.p3")}</span>
          </div>
          <Caption t={t} k="risk" />
        </article>

        {/* Carte 3 (large) : tout en un, avec l'inspecteur */}
        <article className="why-card why-card-all">
          <span className="why-chip">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 6.4L21 9l-5 4.4L17.5 20 12 16.6 6.5 20 8 13.4 3 9l6.4-.6L12 2z" fill="currentColor" /></svg>
            {t("why.all.chip")}
          </span>
          <div className="why-all-body">
            <div className="why-all-text">
              <strong>Bricky</strong>
              <span>{t("why.all.role")}</span>
            </div>
            <div className="why-visual why-visual-all" aria-hidden="true">
              <span className="why-glow why-glow-all" />
              <img className="why-tile why-tile-1" src="/img/biens-3d/immeuble.webp" alt="" loading="lazy" decoding="async" />
              <img className="why-tile why-tile-2" src="/img/biens-3d/appartement.webp" alt="" loading="lazy" decoding="async" />
              <img className="why-tile why-tile-3" src="/img/biens-3d/villa.webp" alt="" loading="lazy" decoding="async" />
              <img className="why-float why-mascot" src="/mascot-inspector.webp" alt="" loading="lazy" decoding="async" />
            </div>
          </div>
          <Caption t={t} k="all" />
        </article>
      </div>
    </section>
  );
}
