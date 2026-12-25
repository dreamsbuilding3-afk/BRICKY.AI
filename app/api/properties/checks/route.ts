import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rateLimit";
import { geocodeAddress } from "@/lib/data/geocode";
import { fetchDpe } from "@/lib/data/dpe";
import { localRules } from "@/lib/data/localRules";
import { getMySubscription } from "@/lib/plan/server";
import type { RegisteredDpe } from "@/lib/buyerTools";

export const maxDuration = 20;

const num = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") { const n = Number(v.replace(",", ".")); return Number.isFinite(n) ? n : null; }
  return null;
};
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

// Contrôles de l'annonce et règles locales : toutes les offres payantes (pas l'aperçu Découverte).
export async function POST(request: Request) {
  const rateLimitResponse = await enforceRateLimit(request, { endpoint: "properties.checks", maxRequests: 30, windowSeconds: 60 });
  if (rateLimitResponse) return rateLimitResponse;

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const sub = await getMySubscription(authorization);
  if (!sub) return NextResponse.json({ error: "plan_unavailable", message: "Impossible de vérifier ton abonnement, réessaie." }, { status: 503 });
  if (!sub.plan_code || sub.plan_code === "decouverte") return NextResponse.json({ error: "plan_required", message: "Disponible avec un abonnement." }, { status: 402 });

  let address = "";
  let surface: number | null = null;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    address = typeof body?.address === "string" ? body.address.trim().slice(0, 256) : "";
    surface = num(body?.surface_m2);
  } catch { /* corps invalide */ }
  if (!address) return NextResponse.json({ error: "Adresse manquante." }, { status: 400 });

  const geo = await geocodeAddress(address).catch(() => null);
  if (!geo?.inseeCode) return NextResponse.json({ error: "Adresse non localisée : contrôles indisponibles." }, { status: 422 });

  let registered: RegisteredDpe | null = null;
  try {
    const dpe = await fetchDpe({ address: geo.label, postalCode: geo.postalCode, surfaceM2: surface ?? undefined });
    if (dpe) {
      const raw = (dpe.raw ?? {}) as Record<string, unknown>;
      registered = {
        dpe_class: dpe.dpeClass ?? null,
        ges_class: dpe.gesClass ?? null,
        date: dpe.diagnosticDate ?? null,
        valid_until: str(raw.date_fin_validite_dpe),
        surface_m2: dpe.surfaceM2 ?? null,
        energy_kwh_m2: num(raw.conso_5_usages_par_m2_ep),
        ges_kg_m2: num(raw.emission_ges_5_usages_par_m2),
        match: dpe.matchQuality ?? null,
      };
      const cost = num(raw.cout_total_5_usages);
      return NextResponse.json({ commune: { insee: geo.inseeCode, name: geo.city ?? null }, rules: localRules(geo.inseeCode), registered_dpe: registered, dpe_energy_cost_annual: cost && registered.match !== "approximate" ? Math.round(cost) : null });
    }
  } catch { /* base ADEME indisponible : on renvoie quand même les règles locales */ }

  return NextResponse.json({ commune: { insee: geo.inseeCode, name: geo.city ?? null }, rules: localRules(geo.inseeCode), registered_dpe: registered, dpe_energy_cost_annual: null });
}
