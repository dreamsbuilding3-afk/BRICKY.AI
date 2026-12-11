// Décor des côtés du haut de l'accueil (bureau uniquement) : deux trous déchirés à la forme libre,
// sous une vitre, qui débordent des bords de l'écran. À gauche, la structure du bien (plan bleu, murs en 3D, marqueurs, loupe) ;
// à droite, le plan papier annoté (post-it, crayon). Images fixes dans public/hero/, chargées
// en arrière-plan CSS pour que le mobile ne les télécharge pas. Styles : app/gen-end.css (.hv-*).
export function HeroVisuals() {
  return (
    <div className="hero-visuals" aria-hidden="true">
      <div className="hv hv-l" />
      <div className="hv hv-r" />
    </div>
  );
}
