import type { Metadata } from "next";
import { Anton, Bricolage_Grotesque, Bungee, Inter, Instrument_Serif } from "next/font/google";
import "./globals.css";
import "./finitions.css";
import "./nav-verre.css";
import "./why.css";
import "./gen-end.css";
import "./titres-flou.css";
import "./titre-fissure.css";
import "./mobile-fluide.css";
import SplashScreen from "../components/SplashScreen";
import { LocaleProvider } from "../components/LocaleProvider";
import { SiteTools } from "../components/SiteTools";
import { PauseOffscreen } from "../components/PauseOffscreen";
import { BlurReveal } from "../components/BlurReveal";

export const metadata: Metadata = {
  metadataBase: new URL("https://bricky-ai-three.vercel.app"),
  title: {
    default: "Bricky — Know the deal before you make it",
    template: "%s · Bricky",
  },
  description: "Analysez un bien immobilier avant de prendre une décision : rendement, cash-flow, risques, cadastre et urbanisme, en un clic.",
  keywords: ["investissement immobilier", "rentabilité locative", "cash-flow", "rendement locatif", "analyse immobilière", "cadastre", "urbanisme PLU"],
  robots: { index: true, follow: true },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    title: "Bricky — Know the deal before you make it",
    description: "Analysez un bien immobilier avant de prendre une décision : rendement, cash-flow, risques, cadastre et urbanisme, en un clic.",
    url: "https://bricky-ai-three.vercel.app",
    siteName: "Bricky",
    locale: "fr_FR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Bricky — Know the deal before you make it",
    description: "Analysez un bien immobilier avant de prendre une décision : rendement, cash-flow, risques, cadastre et urbanisme, en un clic.",
  },
};

// Police d'affichage des grands titres (section île 3D).
const displayFont = Bricolage_Grotesque({ subsets: ["latin"], display: "swap", variable: "--font-display" });
// Police du texte courant (remplace Arial) : voir app/finitions.css.
const bodyFont = Inter({ subsets: ["latin"], display: "swap", variable: "--font-body" });
// Serif italique pour quelques mots mis en valeur (légendes de l’accueil).
const accentFont = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", display: "swap", variable: "--font-accent" });
// Lettrage fissuré des titres de l’analyse (app/titre-fissure.css) : blocs très gras, accents français compris.
const fissureFont = Bungee({ subsets: ["latin", "latin-ext"], weight: "400", display: "swap", variable: "--font-fissure" });
// Grand titre d'accueil, style affiche (capitales condensées) : app/gen-end.css (.hero-poster).
const posterFont = Anton({ subsets: ["latin", "latin-ext"], weight: "400", display: "swap", variable: "--font-poster" });

const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem('bricky_theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.setAttribute('data-theme',t);if(/Android/i.test(navigator.userAgent))document.documentElement.setAttribute('data-os','android');}catch(e){}})();`;

// Titres flous à l'apparition : on cache les grands titres avant le premier affichage, sauf si
// l'utilisateur a demandé moins d'animations. Filet de sécurité : si le script du site ne démarre
// pas (erreur, JavaScript bloqué), les titres réapparaissent nets au bout de 4 secondes.
const BLUR_BOOT_SCRIPT = `(function(){try{if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;var r=document.documentElement;r.setAttribute('data-bx','on');setTimeout(function(){if(!window.__bxReady)r.removeAttribute('data-bx');},4000);}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // data-theme, data-os et data-bx sont posés par les scripts de démarrage avant React : écart attendu.
    <html lang="fr" suppressHydrationWarning className={`${displayFont.variable} ${bodyFont.variable} ${accentFont.variable} ${fissureFont.variable} ${posterFont.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: BLUR_BOOT_SCRIPT }} />
      </head>
      <body>
        <LocaleProvider>
          <SplashScreen />
          <SiteTools />
          {children}
        </LocaleProvider>
        <PauseOffscreen />
        <BlurReveal />
      </body>
    </html>
  );
}
