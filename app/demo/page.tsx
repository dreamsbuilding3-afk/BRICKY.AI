import Link from "next/link";
import { TrendChart } from "../../components/TrendChart";
import { PuzzleAssemble } from "../../components/PuzzleAssemble";

export const metadata = { title: "Exemple d'analyse — Bricky" };

// Page vitrine : une analyse Bricky complète sur un bien FICTIF. Toutes les sections reprennent
// celles d'une vraie analyse (app/analyze/page.tsx) et les chiffres sont cohérents entre eux.

function Metric({ label, value, suffix = "" }: { label: string; value: string | number; suffix?: string }) {
  return <div className="metric"><span>{label}</span><b>{typeof value === "number" ? value.toLocaleString("fr-FR") : value}{suffix}</b></div>;
}
const eur = (n: number) => `${n.toLocaleString("fr-FR")} €`;

// Prix du bien, valeurs de l'exemple
const PRICE = 185000;
const OFFER = { opening: 172000, target: 180000, ceiling: 184000 };
const HISTORY = [
  { year: 2019, v: 2890 }, { year: 2020, v: 3010 }, { year: 2021, v: 3240 }, { year: 2022, v: 3420 },
  { year: 2023, v: 3380 }, { year: 2024, v: 3410 }, { year: 2025, v: 3450 },
];
const offerPos = (v: number) => `${Math.max(2, Math.min(98, ((v - OFFER.opening * 0.97) / (PRICE - OFFER.opening * 0.97)) * 100))}%`;

const FINDINGS = [
  { k: "−7,3 %", t: "sous le prix du marché", d: "comparé aux ventes réelles du quartier" },
  { k: "5 000 €", t: "de marge de négociation", d: "avec les arguments chiffrés à donner au vendeur" },
  { k: "4 200 €", t: "de travaux déjà votés", d: "repérés dans les PV d'assemblée générale" },
  { k: "4", t: "questions à poser", d: "avant de faire une offre" },
];

const SOURCES = [
  { k: "Votre lien", name: "Annonce" },
  { k: "DVF", name: "Ventes réelles" },
  { k: "DGFiP", name: "Cadastre" },
  { k: "Quartier", name: "Loyers" },
  { k: "PV d'AG", name: "Copropriété" },
  { k: "PLU", name: "Urbanisme" },
  { k: "Géorisques", name: "Risques" },
  { k: "Simulateur", name: "Financement" },
];

const EXTRAS = [
  { i: "📄", t: "Dossier PDF prêt à partager", d: "Toute l'analyse en un document propre, pour votre banquier, votre associé ou votre famille." },
  { i: "⚖️", t: "Comparateur jusqu'à 3 biens", d: "Prix au m², rendement, cash-flow et risques côte à côte : Bricky désigne le meilleur choix." },
  { i: "🔔", t: "Alertes", d: "Bricky surveille les nouvelles annonces qui correspondent à vos critères et vous prévient." },
  { i: "📱", t: "Mode visite", d: "Une check-list sur le téléphone pendant la visite, avec photos et travaux repérés ajoutés au budget." },
];

export default function DemoPage() {
  return (
    <main className="page">
      <nav className="nav">
        <Link href="/" className="brand" style={{ textDecoration: "none", color: "inherit" }}>
          <span className="mark">B</span><span>Bricky</span>
        </Link>
        <div className="nav-links">
          <Link className="navlink" href="/pricing">Tarifs</Link>
          <Link className="navlink" href="/login">Se connecter</Link>
          <Link className="nav-cta" href="/analyze">Analyser une annonce →</Link>
        </div>
      </nav>

      <section className="analysis-shell">
        <div className="analysis-intro">
          <span className="eyebrow">Exemple</span>
          <h1>À quoi ressemble une analyse <span className="accent">Bricky</span>.</h1>
          <p className="sub">Un aperçu complet, avec des données fictives, pour vous montrer le résultat avant de créer un compte.</p>
        </div>

        <div className="demo-disclaimer">
          <span>🧪</span>
          <span><b>Exemple fictif</b> — cette page illustre le rendu d'une analyse Bricky avec un bien inventé. Aucune donnée réelle n'est utilisée ici.</span>
        </div>

        {/* Ce que Bricky a trouvé : l'accroche */}
        <section className="demo-findings" aria-labelledby="demo-findings-title">
          <div className="demo-findings-head">
            <span className="eyebrow">En une analyse</span>
            <h2 id="demo-findings-title">Ce que Bricky a trouvé sur ce bien.</h2>
            <p>Ce que l'annonce ne disait pas, en quelques secondes.</p>
          </div>
          <div className="demo-findings-grid">
            {FINDINGS.map((f) => (
              <div className="demo-finding" key={f.t}>
                <b>{f.k}</b>
                <span>{f.t}</span>
                <small>{f.d}</small>
              </div>
            ))}
          </div>
          <div className="demo-roi">
            <span>Marge de négociation repérée : <b>5 000 €</b></span>
            <i aria-hidden="true">vs</i>
            <span>Prix de l'analyse : <b>5 €</b></span>
          </div>
        </section>

        {/* D'où viennent les chiffres : les sources assemblées */}
        <section className="demo-sources" aria-labelledby="demo-sources-title">
          <div className="demo-sources-copy">
            <span className="eyebrow">D'où viennent ces chiffres</span>
            <h2 id="demo-sources-title">Toutes les pièces du dossier, assemblées.</h2>
            <p>L'annonce ne donne qu'une partie de l'histoire. Bricky va chercher le reste dans les données publiques et les documents du bien, puis assemble tout pour vous donner un verdict.</p>
            <ul>
              <li>Les ventes réelles du quartier, pour savoir si le prix est juste</li>
              <li>Le cadastre, l'urbanisme et les risques du terrain</li>
              <li>Les PV d'assemblée générale, lus par l'IA</li>
              <li>Les loyers du secteur et votre financement</li>
            </ul>
          </div>
          <PuzzleAssemble sources={SOURCES} verdict="82/100 · Intéressant" />
        </section>

        <section className="result-panel decision-dashboard">
          <div className="result-head">
            <div>
              <span className="eyebrow">Exemple · Appartement T3, 58 m², Lyon 3e (fictif)</span>
              <h2>Voici ce que Bricky en pense.</h2>
            </div>
            <div className="result-head-actions" style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span className="demo-score"><b>82</b>/100</span>
              <span className="verdict-pill verdict-interesting">Intéressant</span>
            </div>
          </div>

          <div className="metric-grid">
            <Metric label="Prix" value={PRICE} suffix=" €" />
            <Metric label="Loyer estimé" value={850} suffix=" €/mois" />
            <Metric label="Rendement brut" value="5,5" suffix=" %" />
            <Metric label="Cash-flow mensuel" value="+95" suffix=" €" />
          </div>

          <div className="dashboard-section">
            <h3>Pourquoi ce verdict ?</h3>
            <p className="empty-note" style={{ fontSize: 14, lineHeight: 1.6 }}>
              Le prix est inférieur de 7,3 % aux ventes comparables du quartier et le loyer couvre la mensualité avec un cash-flow positif.
              Deux points freinent un « Bon plan » : un ravalement déjà voté par la copropriété et un DPE D qui demandera
              des travaux d'isolation d'ici quelques années. Ce sont aussi vos meilleurs arguments pour négocier.
            </p>
          </div>

          {/* Prix à proposer */}
          <div className="dashboard-section offer-card">
            <div className="section-heading">
              <div><h3>Prix à proposer</h3><small>Estimation indicative · basée sur les ventes réelles du secteur</small></div>
              <span className="market-badge">Marge estimée : 2,7 %</span>
            </div>
            <div className="offer-scale" aria-hidden="true">
              <span className="offer-bar" />
              <span className="offer-dot offer-dot-open" style={{ left: offerPos(OFFER.opening) }} />
              <span className="offer-dot offer-dot-target" style={{ left: offerPos(OFFER.target) }} />
              <span className="offer-dot offer-dot-ask" style={{ left: offerPos(PRICE) }} />
            </div>
            <div className="offer-grid">
              <div><small>Offre d'ouverture</small><b>{eur(OFFER.opening)}</b></div>
              <div className="offer-main"><small>Prix visé</small><b>{eur(OFFER.target)}</b></div>
              <div><small>À ne pas dépasser</small><b>{eur(OFFER.ceiling)}</b></div>
              <div className="offer-ask"><small>Prix demandé</small><b>{eur(PRICE)}</b></div>
            </div>
            <ul className="offer-args">
              <li><b>Ravalement voté · −{eur(4200)}</b><span>Votre quote-part du ravalement voté en AG, à faire payer par le vendeur ou à déduire du prix.</span></li>
              <li><b>DPE D · −{eur(6000)}</b><span>Isolation des combles et des fenêtres à prévoir pour rester louable après 2034.</span></li>
              <li><b>En vente depuis 74 jours</b><span>Au-delà de la durée moyenne du secteur (45 jours) : le vendeur est probablement ouvert à une offre.</span></li>
            </ul>
          </div>

          {/* Valeur marché + évolution */}
          <div className="dashboard-section market-card">
            <div className="section-heading">
              <div><h3>Valeur marché</h3><small>Transactions comparables · même quartier, surface proche</small></div>
              <span className="market-badge">82 % confiance</span>
            </div>
            <div className="market-grid">
              <Metric label="Prix du bien" value={3190} suffix=" €/m²" />
              <Metric label="Marché médian" value={3450} suffix=" €/m²" />
              <Metric label="Valeur estimée" value={199000} suffix=" €" />
              <Metric label="Écart au marché" value="−7,3" suffix=" %" />
            </div>
          </div>

          <div className="dashboard-section">
            <div className="section-heading">
              <div><h3>Évolution des prix (DVF)</h3><small>Prix médian en €/m² par année de transaction · biens comparables dans la commune</small></div>
              <span className="market-badge">+19 % sur 7 ans</span>
            </div>
            <TrendChart unit=" €/m²" ariaLabel="Prix médian au m² par année, de 2019 à 2025 (exemple fictif)" points={HISTORY.map((h) => ({ key: String(h.year), label: String(h.year), value: h.v, display: h.v.toLocaleString("fr-FR") }))} />
            <p className="demo-note">Soit environ +2,9 %/an en moyenne entre 2019 et 2025, sur les ventes réelles comparables.</p>
          </div>

          {/* Achat, financement, scénarios */}
          <div className="dashboard-section">
            <h3>Achat &amp; financement</h3>
            <div className="metric-grid">
              <Metric label="Frais de notaire" value={14300} suffix=" €" />
              <Metric label="Frais de garantie" value={2000} suffix=" €" />
              <Metric label="Travaux" value={8000} suffix=" €" />
              <Metric label="Coût total d'acquisition" value={209300} suffix=" €" />
            </div>
            <div className="metric-grid" style={{ marginTop: 12 }}>
              <Metric label="Apport" value={73000} suffix=" €" />
              <Metric label="Montant emprunté" value={136300} suffix=" €" />
              <Metric label="Mensualité (3,6 % · 25 ans)" value={690} suffix=" €/mois" />
              <Metric label="Cash-flow mensuel" value="+95" suffix=" €" />
            </div>
            <p className="demo-note">Dans une vraie analyse, un simulateur permet de faire varier l'apport, le taux et la durée en direct.</p>
          </div>

          <div className="dashboard-section">
            <h3>Scénarios</h3>
            <div className="scenario-grid">
              <div className="scenario"><span>Conservateur</span><b>3,4 %</b><small>rendement net · 2 mois de vacance / an</small></div>
              <div className="scenario"><span>Base</span><b>4,2 %</b><small>rendement net · loyer de marché</small></div>
              <div className="scenario"><span>Optimiste</span><b>5,1 %</b><small>rendement net · loyer meublé</small></div>
            </div>
          </div>

          {/* Copropriété lue par l'IA */}
          <div className="dashboard-section">
            <h3>Copropriété : ce que disent les PV d'AG</h3>
            <div className="copro-card copro-attention">
              <div className="copro-head">
                <span className="dossier-k">Copropriété · 3 PV d'AG et relevés de charges lus</span>
                <span className="copro-badge">À surveiller</span>
              </div>
              <div className="copro-block">
                <b>Travaux · {eur(42000)} votés pour l'immeuble</b>
                <ul className="copro-works">
                  <li><span className="copro-st copro-st-vote">voté</span>Ravalement de façade · {eur(42000)} · 2026</li>
                  <li><span className="copro-st copro-st-refus">refusé</span>Remplacement de l'ascenseur · {eur(68000)} · reporté</li>
                </ul>
                <p className="copro-note">Votre quote-part estimée : environ {eur(4200)}. Demandez au vendeur qui paie les appels de fonds déjà votés.</p>
              </div>
              <div className="copro-block"><b>Impayés de charges</b><p>Aucun impayé significatif repéré.</p></div>
              <p className="copro-note">Budget annuel de la copro : {eur(38500)}. Fonds de travaux : {eur(18500)}.</p>
              <p className="copro-src">Lu par l'IA de Bricky.</p>
            </div>
          </div>

          {/* Terrain, urbanisme, risques */}
          <div className="dashboard-section">
            <div className="section-heading">
              <div><span className="eyebrow">Donnée foncière</span><h3>Plan cadastral &amp; urbanisme</h3><small>Cadastre (DGFiP) · Géoportail de l'Urbanisme</small></div>
              <span className="market-badge">✓ Parcelle identifiée</span>
            </div>
            <div className="metric-grid">
              <Metric label="Référence cadastrale" value="AB 0142" />
              <Metric label="Surface de la parcelle" value={312} suffix=" m²" />
              <Metric label="Zonage PLU-H" value="UCe3" />
              <Metric label="Vocation" value="Habitat mixte" />
            </div>
          </div>

          <div className="dashboard-section">
            <div className="section-heading">
              <div><span className="eyebrow">Étude du terrain</span><h3>Risques de sol &amp; environnement</h3><small>Géorisques (BRGM / ministère de la Transition écologique)</small></div>
              <span className="market-badge">3 aléas recensés</span>
            </div>
            <div className="risk-list">
              <div className="risk-item">
                <b>Retrait-gonflement des argiles</b>
                <span>Aléa moyen</span>
                <p>Une étude de sol est recommandée avant travaux d'extension.</p>
              </div>
              <div className="risk-item">
                <b>Risque inondation</b>
                <span>Aléa faible</span>
                <p>Aucun signal fort identifié sur la parcelle.</p>
              </div>
              <div className="risk-item">
                <b>Radon</b>
                <span>Potentiel faible</span>
                <p>Aucune mesure particulière à prévoir.</p>
              </div>
            </div>
          </div>

          <div className="dashboard-section">
            <div className="section-heading">
              <div><span className="eyebrow">Environnement</span><h3>Localisation &amp; alentours</h3><small>Points d'intérêt à proximité (OpenStreetMap)</small></div>
              <span className="market-badge">27 points trouvés</span>
            </div>
            <div className="poi-groups">
              <div className="poi-group"><div className="poi-group-title">Transports <span>(4)</span></div><ul><li>Métro B · Place Guichard <span>280 m</span></li><li>Tram T1 · Liberté <span>450 m</span></li><li>Vélo'v <span>120 m</span></li></ul></div>
              <div className="poi-group"><div className="poi-group-title">Écoles <span>(3)</span></div><ul><li>École maternelle <span>230 m</span></li><li>École élémentaire <span>310 m</span></li><li>Collège <span>650 m</span></li></ul></div>
              <div className="poi-group"><div className="poi-group-title">Commerces <span>(14)</span></div><ul><li>Boulangerie <span>90 m</span></li><li>Supermarché <span>300 m</span></li><li>Pharmacie <span>150 m</span></li></ul></div>
              <div className="poi-group"><div className="poi-group-title">Espaces verts <span>(2)</span></div><ul><li>Square <span>200 m</span></li><li>Parc <span>600 m</span></li></ul></div>
            </div>
          </div>

          {/* Questions et vérifications */}
          <div className="dashboard-section">
            <h3>Données manquantes : les questions à poser</h3>
            <div className="missing-list">
              <div><b>Taxe foncière</b><p>« Pouvez-vous me transmettre le dernier avis de taxe foncière ? »</p></div>
              <div><b>Charges de copropriété</b><p>« Quel est le montant des charges annuelles, et la part récupérable sur le locataire ? »</p></div>
              <div><b>Date du dernier ravalement</b><p>« Qui règle les appels de fonds du ravalement voté : vous ou l'acheteur ? »</p></div>
              <div><b>Diagnostic électrique</b><p>« L'installation a-t-elle été refaite ? Pouvez-vous m'envoyer le diagnostic ? »</p></div>
            </div>
          </div>

          <div className="dashboard-section">
            <div className="section-heading"><div><h3>Checklist de vérification</h3><small>2/4 points traités avant de vous engager</small></div></div>
            <div className="checklist-list">
              <div className="checklist-item" style={{ cursor: "default" }}>
                <input type="checkbox" readOnly checked={false} aria-label="Demander le règlement de copropriété" />
                <div><b>Demander le règlement de copropriété</b><p>À réclamer au vendeur avant toute offre.</p></div>
              </div>
              <div className="checklist-item" style={{ cursor: "default" }}>
                <input type="checkbox" readOnly checked={true} aria-label="Vérifier l'historique des sinistres" />
                <div><b>Vérifier l'historique des sinistres</b><p>Aucun sinistre déclaré sur les 10 dernières années.</p></div>
              </div>
              <div className="checklist-item" style={{ cursor: "default" }}>
                <input type="checkbox" readOnly checked={true} aria-label="Comparer le loyer au marché" />
                <div><b>Comparer le loyer au marché</b><p>850 € : dans la fourchette du quartier pour un T3.</p></div>
              </div>
              <div className="checklist-item" style={{ cursor: "default" }}>
                <input type="checkbox" readOnly checked={false} aria-label="Faire chiffrer l'isolation" />
                <div><b>Faire chiffrer l'isolation</b><p>Pour confirmer le budget du DPE avant l'offre.</p></div>
              </div>
            </div>
          </div>
        </section>

        {/* Le reste de Bricky */}
        <section className="demo-extras" aria-labelledby="demo-extras-title">
          <div className="demo-findings-head">
            <span className="eyebrow">Et ce n'est pas tout</span>
            <h2 id="demo-extras-title">Après l'analyse, Bricky continue de travailler.</h2>
          </div>
          <div className="demo-extras-grid">
            {EXTRAS.map((x) => (
              <div className="demo-extra" key={x.t}>
                <span aria-hidden="true">{x.i}</span>
                <b>{x.t}</b>
                <p>{x.d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="cta-band" style={{ marginTop: 40 }}>
          <h2>Tout ça pour votre bien, pour 5 €.</h2>
          <Link className="nav-cta" href="/analyze">Analyser une annonce →</Link>
          <div className="trial-note trial-note-light">Sans abonnement · paiement à l'analyse</div>
        </section>
      </section>

      <footer className="footer">
        <span>Bricky · Property intelligence, built for decisions.</span>
        <span className="footer-links">
          <a href="/legal/mentions-legales">Mentions légales</a>
          <a href="/legal/cgu">CGU</a>
          <a href="/legal/confidentialite">Confidentialité</a>
        </span>
      </footer>
    </main>
  );
}
