import { NextResponse } from "next/server";
import { quotaReachedResponse, type QuotaCheck } from "@/lib/plan/server";
import { enforceRateLimit } from "@/lib/rateLimit";
import { logError } from "@/lib/logError";
import { geocodeAddress } from "@/lib/data/geocode";
import { fetchDvfComparables } from "@/lib/data/dvf";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function num(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

async function rpc(name: string, body: Record<string, unknown>, authorization: string) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY!,
      Authorization: authorization,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const text = await response.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!response.ok) throw new Error(`${name}: ${typeof data === "string" ? data : JSON.stringify(data)}`);
  return data;
}

// Ventes comparables (DVF open data du Cerema), au format attendu par
// ingest_market_comparables_v1. L'ancienne source (api.cquest.org) ne renvoyait plus rien :
// aucune vente n'avait jamais été enregistrée.
async function fetchComparables(input: {
  inseeCode: string;
  latitude: number;
  longitude: number;
  surfaceM2: number | null;
  propertyType: string | null;
  city: string | null;
}) {
  const sales = await fetchDvfComparables({
    inseeCode: input.inseeCode,
    latitude: input.latitude,
    longitude: input.longitude,
    surfaceM2: input.surfaceM2 ?? undefined,
    propertyType: input.propertyType ?? undefined,
    // La source ne donne pas le nom de la commune : celle du bien (même code INSEE).
    city: input.city || input.inseeCode,
  });
  return sales.map((sale) => ({
    source: "DVF",
    transaction_date: sale.transactionDate ?? null,
    address: sale.address ?? null,
    city: sale.city ?? null,
    surface_m2: sale.surfaceM2 ?? null,
    price: sale.price ?? null,
    price_m2: sale.priceM2 ? Math.round(sale.priceM2 * 100) / 100 : null,
    distance_m: sale.distanceM !== undefined ? Math.round(sale.distanceM) : null,
  }));
}

const OVERPASS_URLS = [
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.openstreetmap.ru/api/interpreter",
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Phase D (audit formulaire point 26, section 2) : distance au centre-ville. Décision
// produit (Claude, mandat "tout construire d'un coup") : le "centre-ville" de référence
// est le centroïde administratif de la commune, obtenu via le même géocodage IGN/BAN que
// le reste de l'app (geocodeAddress), en géocodant le nom de la commune seule plutôt que
// l'adresse complète du bien. Best-effort : null si le géocodage échoue, ne bloque jamais
// l'analyse.
async function findCityCenterDistanceKm(city: string, latitude: number, longitude: number): Promise<number | null> {
  try {
    const geo = await geocodeAddress(`${city}, France`);
    if (!geo) return null;
    return Math.round(haversineKm(latitude, longitude, geo.latitude, geo.longitude) * 100) / 100;
  } catch {
    return null;
  }
}

// Phase D (audit formulaire point 26, section 2) : distance à la plage la plus proche.
// Réutilise la même API Overpass/OpenStreetMap que les POI de proximité (voir
// app/api/location/lookup/route.ts), avec un rayon large (20 km) car une plage pertinente
// pour un investissement peut être à plusieurs kilomètres même pour un bien "côtier".
// Best-effort : renvoie null (pas une erreur) si aucune plage n'est trouvée dans le rayon
// ou si Overpass est indisponible — la majorité des biens ne sont pas en zone côtière.
async function findNearestBeachKm(latitude: number, longitude: number): Promise<number | null> {
  const RADIUS_M = 20000;
  const query = `[out:json][timeout:20];(node(around:${RADIUS_M},${latitude},${longitude})[natural=beach];way(around:${RADIUS_M},${latitude},${longitude})[natural=beach];);out center 20;`;
  for (const overpassUrl of OVERPASS_URLS) {
    try {
      const response = await fetch(overpassUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "BrickyAI-App/1.0 (immo analysis; contact via app)",
          Accept: "application/json",
        },
        body: "data=" + encodeURIComponent(query),
        signal: AbortSignal.timeout(13000),
        cache: "no-store",
      });
      if (!response.ok) continue;
      const data = (await response.json()) as { elements?: Array<Record<string, unknown>> };
      const elements = Array.isArray(data.elements) ? data.elements : [];
      let best: number | null = null;
      for (const el of elements) {
        const lat = typeof el.lat === "number" ? el.lat : (el.center as { lat?: number } | undefined)?.lat;
        const lon = typeof el.lon === "number" ? el.lon : (el.center as { lon?: number } | undefined)?.lon;
        if (lat == null || lon == null) continue;
        const d = haversineKm(latitude, longitude, lat, lon);
        if (best === null || d < best) best = d;
      }
      return best !== null ? Math.round(best * 100) / 100 : null;
    } catch {
      continue;
    }
  }
  return null;
}

async function estimateMonthlyRent(
  inseeCode: string,
  surfaceM2: number,
  propertyType: string | null,
  authorization: string,
): Promise<{ monthly_rent: number; rent_m2: number; property_type_used: "apartment" | "house"; r2: number | null; nbobs: number | null } | null> {
  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/rent_indicators?insee_code=eq.${inseeCode}&select=*`,
    { headers: { apikey: SUPABASE_ANON_KEY!, Authorization: authorization }, cache: "no-store" },
  );
  if (!response.ok) return null;
  const rows = await response.json();
  const row = Array.isArray(rows) && rows[0] ? rows[0] : null;
  if (!row) return null;

  const useHouse = propertyType === "house" || propertyType === "maison";
  const rentM2 = useHouse ? num(row.rent_m2_house) : num(row.rent_m2_apartment);
  const r2 = useHouse ? num(row.rent_m2_house_r2) : num(row.rent_m2_apartment_r2);
  const nbobs = useHouse ? num(row.rent_m2_house_nbobs_commune) : num(row.rent_m2_apartment_nbobs_commune);
  if (rentM2 === null || rentM2 <= 0) return null;

  return {
    monthly_rent: Math.round(rentM2 * surfaceM2 * 100) / 100,
    rent_m2: rentM2,
    property_type_used: useHouse ? "house" : "apartment",
    r2,
    nbobs,
  };
}

export async function POST(request: Request) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return NextResponse.json({ error: "Supabase environment variables are not configured." }, { status: 500 });
  }

  // Mesure du temps de chaque étape (renvoyée dans `work`, voir app/analyze/AnalysisWork.tsx).
  const startedAt = Date.now();
  const timings: Record<string, number> = {};
  const since = (t: number) => Date.now() - t;
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const rateLimitResponse = await enforceRateLimit(request, { endpoint: "properties.analyze", maxRequests: 20, windowSeconds: 60 });
  if (rateLimitResponse) return rateLimitResponse;

  const quotaCheck = await rpc("check_analysis_quota", {}, authorization) as QuotaCheck;
  if (quotaCheck && quotaCheck.allowed === false) return quotaReachedResponse(quotaCheck, authorization);

  let payload: unknown;
  try { payload = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 }); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Property payload must be an object." }, { status: 400 });
  }

  try {
    const rawBody = payload as Record<string, unknown>;
    const payloadForIngest = { ...rawBody };
    const financialFieldKeys = ["monthly_rent", "down_payment", "loan_rate_pct", "loan_duration_years", "renovation_budget", "annual_property_tax", "annual_insurance", "annual_maintenance", "annual_management_fees", "other_annual_charges", "vacancy_rate", "agency_fees", "file_fees", "borrower_insurance_annual", "financing_fees", "deferral_months", "loan_type", "rate_type", "tax_bracket_pct"];
    const existingFinancial = (rawBody.financial as Record<string, unknown> | undefined) || {};
    const financialUpdates: Record<string, unknown> = {};
    for (const key of financialFieldKeys) {
      const v = rawBody[key];
      if (v !== undefined && v !== null && v !== "") financialUpdates[key] = v;
    }
    if (Object.keys(financialUpdates).length > 0) {
      payloadForIngest.financial = { ...existingFinancial, ...financialUpdates };
    }

    // Phase B (audit formulaire point 26) : caractéristiques complémentaires du bien,
    // diagnostics techniques manuels, régime locatif, travaux par horizon — mêmes clés
    // à plat envoyées par le frontend, regroupées ici dans payload.characteristics
    // pour ingest_property, suivant exactement le même principe que payload.financial.
    const characteristicsFieldKeys = ["bathrooms", "toilets", "has_elevator", "has_balcony", "has_terrace", "has_garden", "has_pool", "parking_spaces", "has_garage", "has_cellar", "has_attic", "view_type", "exposure", "renovation_year", "overall_condition", "is_furnished", "exterior_surface_m2", "country", "neighborhood", "energy_consumption_kwh", "energy_cost_annual_estimate", "heating_type", "heating_mode", "hot_water_type", "insulation_quality", "roof_condition", "electrical_compliance", "gas_compliance", "sanitation_type", "asbestos_status", "lead_status", "termite_status", "rental_regime", "seasonality_notes", "immediate_works_budget", "future_works_notes", "major_works_planned"];
    const existingCharacteristics = (rawBody.characteristics as Record<string, unknown> | undefined) || {};
    const characteristicsUpdates: Record<string, unknown> = {};
    for (const key of characteristicsFieldKeys) {
      const v = rawBody[key];
      if (v !== undefined && v !== null && v !== "") characteristicsUpdates[key] = v;
    }
    if (Object.keys(characteristicsUpdates).length > 0) {
      payloadForIngest.characteristics = { ...existingCharacteristics, ...characteristicsUpdates };
    }

    // Auto-géocodage AVANT ingestion (fix Phase A/B, audit point 26) : si aucune
    // coordonnée/code INSEE/code postal n'a été fourni mais qu'on a une adresse, on
    // géolocalise nous-mêmes (même service que les autres panneaux de la page
    // d'analyse) et on injecte le résultat dans payloadForIngest avant d'appeler
    // ingest_property — jusqu'ici ce géocodage n'avait lieu qu'après l'insertion en
    // base, donc latitude/longitude/insee_code/postal_code n'étaient jamais
    // réellement persistés sur la ligne `properties`, seulement utilisés en mémoire
    // pour DVF/l'estimation de loyer dans le reste de cette requête.
    const ingestBody = payloadForIngest as Record<string, unknown>;
    let latitude = num(ingestBody.latitude);
    let longitude = num(ingestBody.longitude);
    let inseeCode = typeof ingestBody.insee_code === "string" && ingestBody.insee_code ? ingestBody.insee_code : null;
    const hasPostalCode = typeof ingestBody.postal_code === "string" && ingestBody.postal_code.trim() !== "";
    if ((latitude === null || longitude === null || !inseeCode || !hasPostalCode) && typeof ingestBody.address === "string" && ingestBody.address.trim()) {
      const fullAddress = [ingestBody.address, typeof ingestBody.city === "string" ? ingestBody.city : null].filter(Boolean).join(", ");
      const tGeo = Date.now();
      try {
        const geo = await geocodeAddress(fullAddress);
        if (geo) {
          if (latitude === null) { latitude = geo.latitude; payloadForIngest.latitude = geo.latitude; }
          if (longitude === null) { longitude = geo.longitude; payloadForIngest.longitude = geo.longitude; }
          if (!inseeCode && geo.inseeCode) { inseeCode = geo.inseeCode; payloadForIngest.insee_code = geo.inseeCode; }
          if (!hasPostalCode && geo.postalCode) payloadForIngest.postal_code = geo.postalCode;
          if (!ingestBody.ban_id && geo.banId) payloadForIngest.ban_id = geo.banId;
          if (!ingestBody.geocoding_confidence && geo.confidence) payloadForIngest.geocoding_confidence = geo.confidence;
        }
      } catch {
        // Géocodage best-effort : on continue sans DVF/estimation de loyer si indisponible.
      }
      timings.geocode_ms = since(tGeo);
    }

    const tIngest = Date.now();
    let result = await rpc("ingest_property", { p_payload: payloadForIngest }, authorization) as { property_id?: string; analysis_id?: string; analysis?: unknown };
    timings.ingest_ms = since(tIngest);
    const analysisId = result?.analysis_id;
    const body = payloadForIngest as Record<string, unknown>;
    const financial = (body.financial as Record<string, unknown> | undefined) || {};
    const userProvidedRent = num(financial.monthly_rent) ?? num(rawBody.monthly_rent);

    // Step 1: market comparables (DVF), if we have coordinates.
    let comparablesFound: number | null = null;
    let market: unknown = { status: "insufficient_data", note: "Coordonnées absentes : aucune recherche DVF automatique." };
    if (analysisId && latitude !== null && longitude !== null && inseeCode) {
      const tDvf = Date.now();
      try {
        const comparables = await fetchComparables({
          inseeCode,
          latitude,
          longitude,
          surfaceM2: num(body.surface_m2),
          propertyType: typeof body.property_type === "string" ? body.property_type : null,
          city: typeof body.city === "string" ? body.city : null,
        });
        // Trace en base si la source ne renvoie rien : permet de voir un problème de source.
        if (comparables.length === 0) await logError("properties.analyze.dvf", "Aucune vente DVF trouvée", { insee_code: inseeCode });
        const marketIngestion = await rpc("ingest_market_comparables_v1", {
          p_analysis_id: analysisId,
          p_comparables: comparables,
        }, authorization);
        const refreshed = await rpc("refresh_market_from_comparables_v1", { p_analysis_id: analysisId }, authorization);
        market = { ingestion: marketIngestion, refreshed };
        comparablesFound = comparables.length;
        result = { ...result, analysis: (refreshed as { analysis?: unknown })?.analysis ?? result.analysis };
      } catch (marketError) {
        await logError("properties.analyze.dvf", marketError, { insee_code: inseeCode });
        market = { status: "unavailable", note: marketError instanceof Error ? marketError.message : "Market data unavailable" };
      }
      timings.dvf_ms = since(tDvf);
    }

    // Step 2: ANIL "Carte des loyers" rent reference. Runs last so its
    // final re-analysis (and its "estimated rent" note) is not wiped out
    // by a later market refresh.
    // - If the user did not provide a rent, the ANIL estimate is applied
    //   as the working monthly_rent (apply_rent_estimate_v1).
    // - If the user did provide their own rent, the ANIL figure is instead
    //   kept only as a reference (save_rent_reference_v1) so the risk engine
    //   can flag an optimistic/pessimistic rent vs. the local sector reference,
    //   without overwriting the user's own input.
    let rentEstimate: unknown = null;
    if (analysisId && inseeCode) {
      const surface = num(body.surface_m2);
      if (surface && surface > 0) {
        const tRent = Date.now();
        try {
          const estimate = await estimateMonthlyRent(
            inseeCode,
            surface,
            typeof body.property_type === "string" ? body.property_type : null,
            authorization,
          );
          if (estimate) {
            if (!userProvidedRent) {
              const applied = await rpc("apply_rent_estimate_v1", {
                p_analysis_id: analysisId,
                p_monthly_rent: estimate.monthly_rent,
                p_source: "anil_carte_des_loyers_2025",
              }, authorization);
              rentEstimate = { ...estimate, applied };
              result = { ...result, analysis: (applied as { analysis?: unknown })?.analysis ?? result.analysis };
            } else {
              const saved = await rpc("save_rent_reference_v1", {
                p_analysis_id: analysisId,
                p_rent_m2_reference: estimate.rent_m2,
                p_monthly_reference: estimate.monthly_rent,
                p_source: "anil_carte_des_loyers_2025",
              }, authorization);
              rentEstimate = { ...estimate, reference_only: true, saved };
              result = { ...result, analysis: (saved as { analysis?: unknown })?.analysis ?? result.analysis };
            }
          }
        } catch (rentError) {
          rentEstimate = { status: "unavailable", note: rentError instanceof Error ? rentError.message : "Rent estimate unavailable" };
        }
        timings.rent_ms = since(tRent);
      }
    }

    // Step 3: distance centre-ville / plage (Phase D, audit point 26, section 2).
    // Best-effort, ne modifie pas result.analysis (ces distances n'entrent pas dans le
    // scoring risque/marché/décision, contrairement au loyer ANIL) : simple
    // enrichissement persisté sur `properties`, exposé séparément dans la réponse.
    let locationDistances: unknown = null;
    if (analysisId && result?.property_id && latitude !== null && longitude !== null) {
      const tDist = Date.now();
      try {
        const city = typeof body.city === "string" ? body.city : null;
        const [cityCenterKm, beachKm] = await Promise.all([
          city ? findCityCenterDistanceKm(city, latitude, longitude) : Promise.resolve(null),
          findNearestBeachKm(latitude, longitude),
        ]);
        if (cityCenterKm !== null || beachKm !== null) {
          await rpc("save_location_distances_v1", {
            p_property_id: result.property_id,
            p_distance_city_center_km: cityCenterKm,
            p_distance_beach_km: beachKm,
          }, authorization);
        }
        locationDistances = { distance_city_center_km: cityCenterKm, distance_beach_km: beachKm };
      } catch (distanceError) {
        locationDistances = { status: "unavailable", note: distanceError instanceof Error ? distanceError.message : "Location distances unavailable" };
      }
      timings.distances_ms = since(tDist);
    }

    // Résumé du travail réellement fait, affiché étape par étape à l'utilisateur (app/analyze/AnalysisWork.tsx).
    const distances = (locationDistances ?? {}) as { distance_city_center_km?: number | null; distance_beach_km?: number | null };
    const work = {
      geocoded: latitude !== null && longitude !== null,
      comparables_found: comparablesFound,
      rent_reference_m2: (rentEstimate as { rent_m2?: number } | null)?.rent_m2 ?? null,
      distance_city_center_km: distances.distance_city_center_km ?? null,
      distance_beach_km: distances.distance_beach_km ?? null,
      duration_ms: since(startedAt),
      timings_ms: timings,
    };
    // Une ligne par analyse dans les journaux Vercel (aucune donnée personnelle).
    console.log("[analyse-temps]", JSON.stringify({ total_ms: work.duration_ms, ...timings }));
    return NextResponse.json({ ...result, market, rent_estimate: rentEstimate, location_distances: locationDistances, work }, { status: 200 });
  } catch (error) {
    await logError("properties.analyze", error);
    return NextResponse.json({ error: "Property analysis failed.", details: error instanceof Error ? error.message : error }, { status: 422 });
  }
}
