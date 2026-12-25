// Mesure des conversions, anonyme (migration supabase/migrations/20261203100000_mesure_conversions.sql).
//
// track("plan_click", { plan: "pro", billing: "yearly", from: "card" })
//
// - Aucune donnée personnelle : un identifiant de visite tiré au hasard, gardé le temps de
//   l'onglet (sessionStorage), jamais de cookie, jamais d'e-mail ni d'identifiant de compte.
// - Rien n'est envoyé si le navigateur demande « Do Not Track » ou « Global Privacy Control ».
// - Envoi « keepalive » : l'événement part même si le clic quitte la page (vers le paiement).
// - Ne bloque jamais le site : toute erreur est ignorée (par exemple avant la migration).

export type MarketingEvent =
  | "pricing_view"
  | "plan_click"
  | "pack_click"
  | "downsell_shown"
  | "downsell_dismissed"
  | "checkout_view"
  | "paywall_shown"
  | "paywall_last_shown"
  | "paywall_pro_click"
  | "paywall_dismissed"
  | "analysis_timing";

type Props = Record<string, string | number | boolean | null | undefined>;

const SESSION_KEY = "bricky_mesure_visite";

function visitId(): string | null {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

function optedOut() {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  return n.doNotTrack === "1" || n.globalPrivacyControl === true;
}

export function track(event: MarketingEvent, props: Props = {}) {
  if (typeof window === "undefined") return;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || optedOut()) return;
  const session = visitId();
  if (!session) return;
  const clean: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(props)) if (v !== null && v !== undefined) clean[k] = v;
  try {
    void fetch(`${url}/rest/v1/rpc/track_marketing_event`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({ p_event: event, p_session: session, p_path: location.pathname, p_props: clean }),
    }).catch(() => {});
  } catch {
    // la mesure ne doit jamais gêner la visite
  }
}
