import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rateLimit";
import { geocodeAddress } from "@/lib/data/geocode";
import { requireFeature } from "@/lib/plan/server";
import { AREA_DATA_FEATURE } from "@/lib/plan/features";
import { fetchCrimeAndPopulation, fetchFibre, fetchIncome, fetchMacro, fetchNoise, fetchPermits, fetchPropertyTax, fetchVacancy } from "@/lib/data/quartier";

export const maxDuration = 30;

// « Le quartier en données » : réservé aux offres Pro et Agence (vérifié ici, pas seulement à l'écran).
export async function POST(request: Request) {
  const rateLimitResponse = await enforceRateLimit(request, { endpoint: "quartier", maxRequests: 20, windowSeconds: 60 });
  if (rateLimitResponse) return rateLimitResponse;

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const { denied } = await requireFeature(authorization, AREA_DATA_FEATURE);
  if (denied) return denied;

  let address = "";
  try {
    const body = (await request.json()) as Record<string, unknown>;
    address = typeof body?.address === "string" ? body.address.trim().slice(0, 256) : "";
  } catch { /* corps invalide */ }
  if (!address) return NextResponse.json({ error: "Adresse manquante." }, { status: 400 });

  const geo = await geocodeAddress(address).catch(() => null);
  if (!geo?.inseeCode) {
    return NextResponse.json({ error: "Adresse non localisée : impossible de retrouver la commune." }, { status: 422 });
  }

  const started = Date.now();
  const insee = geo.inseeCode;
  const [crimePop, income, vacancy, tax, permits, fibre, noise, macro] = await Promise.allSettled([
    fetchCrimeAndPopulation(insee),
    fetchIncome(insee),
    fetchVacancy(insee),
    fetchPropertyTax(insee),
    fetchPermits(insee, geo.postalCode ?? ""),
    fetchFibre(insee),
    fetchNoise(geo.latitude, geo.longitude),
    fetchMacro(),
  ]);
  const ok = <T,>(r: PromiseSettledResult<T>): T | null => (r.status === "fulfilled" ? r.value : null);
  const failed = [crimePop, income, vacancy, tax, permits, fibre, noise, macro].filter((r) => r.status === "rejected").length;
  console.log("[quartier]", JSON.stringify({ insee, ms: Date.now() - started, failed }));

  return NextResponse.json({
    commune: { insee, name: geo.city ?? null, postal_code: geo.postalCode ?? null },
    crime: ok(crimePop)?.crime ?? null,
    population: ok(crimePop)?.population ?? null,
    income: ok(income),
    vacancy: ok(vacancy),
    property_tax: ok(tax),
    permits: ok(permits),
    fibre: ok(fibre),
    noise: ok(noise),
    macro: ok(macro),
  });
}
