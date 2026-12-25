// Données du quartier (commune) pour l'analyse Pro/Agence : délinquance, population,
// niveau de vie, logements vacants. Sources publiques, interrogées à la demande via
// l'API tabulaire de data.gouv.fr (réponses mises en cache 24 h).
//
// - Délinquance : SSMSI (ministère de l'Intérieur), base communale 2016→dernière année.
//   Taux pour 1 000 habitants (pour 1 000 logements pour les cambriolages). Les communes à
//   faible effectif ne sont pas diffusées : on le dit, on n'invente rien.
// - Population : même base SSMSI (population municipale Insee par millésime).
// - Niveau de vie médian : Insee Filosofi 2023 (copie data.gouv.fr, licence ODbL).
// - Logements vacants du parc privé : LOVAC (Cerema / ministère de la Transition écologique).

const TABULAR = "https://tabular-api.data.gouv.fr/api/resources";

// Ressources data.gouv.fr (à mettre à jour si le producteur republie sous un autre identifiant).
const RID = {
  delinquanceCommune: "44ef4323-1097-48d5-8719-3c544b55d294",
  delinquanceRegion: "75753852-aca0-4c53-bfd4-a29513358d2f",
  niveauVieCommune: "1187a4c9-711f-4d16-b775-a313a09627b6",
  niveauVieFrance: "02b5d3a9-1f59-46fa-8f60-f02d2826de0a",
  lovacCommune: "2e0417b4-902d-4c60-90e7-bf5df148cb87",
};

type Row = Record<string, unknown>;

async function tabular(rid: string, params: Record<string, string>, timeoutMs = 7000): Promise<Row[]> {
  // Les agrégations (« COL__groupby », « COL__sum ») s'écrivent sans « = » : on construit la requête à la main.
  const all = { ...params };
  const isAggregate = Object.keys(all).some((k) => /__(groupby|sum|count|avg|min|max)$/.test(k));
  if (!("page_size" in all) && !isAggregate) all.page_size = "200";
  const query = Object.entries(all).map(([k, v]) => (v === "" ? encodeURIComponent(k) : `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)).join("&");
  const url = `${TABULAR}/${rid}/data/?${query}`;
  const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs), next: { revalidate: 86400 } });
  if (!res.ok) throw new Error(`data.gouv.fr ${res.status}`);
  const body = (await res.json()) as { data?: Row[] };
  return Array.isArray(body.data) ? body.data : [];
}

// Le nom de la colonne « code commune » change chaque année (CODGEO_2026, CODGEO_26…) :
// on le lit dans le profil de la ressource, avec une valeur par défaut.
const codeColumnCache = new Map<string, string>();
async function codeColumn(rid: string, fallback: string): Promise<string> {
  const cached = codeColumnCache.get(rid);
  if (cached) return cached;
  try {
    const res = await fetch(`${TABULAR}/${rid}/profile/`, { signal: AbortSignal.timeout(5000), next: { revalidate: 86400 } });
    const body = (await res.json()) as { profile?: { header?: string[] } };
    const found = body.profile?.header?.find((h) => /^CODGEO_/i.test(h));
    if (found) { codeColumnCache.set(rid, found); return found; }
  } catch { /* on garde la valeur par défaut */ }
  return fallback;
}

const num = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") { const n = Number(v.replace(",", ".")); if (Number.isFinite(n)) return n; }
  return null;
};

// Paris, Lyon, Marseille : arrondissements ↔ commune entière.
export function parentCommune(code: string): string {
  if (/^751(0[1-9]|1\d|20)$/.test(code)) return "75056";
  if (/^6938[1-9]$/.test(code)) return "69123";
  if (/^132(0[1-9]|1[0-6])$/.test(code)) return "13055";
  return code;
}
function arrondissements(code: string): string[] | null {
  const range = (prefix: string, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${String(from + i).padStart(2, "0")}`);
  if (code === "75056") return range("751", 1, 20);
  if (code === "69123") return range("6938", 1, 9).map((c) => c.slice(0, 5));
  if (code === "13055") return range("132", 1, 16);
  return null;
}

// ---------------------------------------------------------------------------
// Délinquance + population
// ---------------------------------------------------------------------------

export const CRIME_INDICATORS: { key: string; label: string; per: "habitants" | "logements" }[] = [
  { key: "Cambriolages de logement", label: "Cambriolages de logement", per: "logements" },
  { key: "Vols sans violence contre des personnes", label: "Vols sans violence (personnes)", per: "habitants" },
  { key: "Violences physiques hors cadre familial", label: "Violences physiques (hors famille)", per: "habitants" },
  { key: "Destructions et dégradations volontaires", label: "Destructions et dégradations", per: "habitants" },
  { key: "Vols de véhicule", label: "Vols de véhicule", per: "habitants" },
];

export type CrimeItem = {
  label: string;
  per: "habitants" | "logements";
  diffused: boolean;
  count: number | null;
  rate: number | null;
  france_rate: number | null;
  rate_before: number | null;
  year_before: number | null;
};
export type CrimeData = { year: number; items: CrimeItem[]; source: string };
export type PopulationData = { population: number; year: number; population_before: number | null; year_before: number | null; change_pct: number | null; source: string };

export async function fetchCrimeAndPopulation(insee: string): Promise<{ crime: CrimeData | null; population: PopulationData | null }> {
  const col = await codeColumn(RID.delinquanceCommune, "CODGEO_2026");
  const rows = await tabular(RID.delinquanceCommune, { [`${col}__exact`]: insee });
  if (!rows.length) return { crime: null, population: null };

  const year = Math.max(...rows.map((r) => num(r.annee) ?? 0));
  const yearBefore = year - 3;

  // Population : millésimes Insee distincts présents dans la base.
  const byMillesime = new Map<number, number>();
  for (const r of rows) {
    const y = num(r.insee_pop_millesime); const p = num(r.insee_pop);
    if (y && p) byMillesime.set(y, p);
  }
  const millesimes = [...byMillesime.keys()].sort((a, b) => a - b);
  let population: PopulationData | null = null;
  if (millesimes.length) {
    const last = millesimes[millesimes.length - 1];
    const first = millesimes[0];
    const pLast = byMillesime.get(last)!; const pFirst = first !== last ? byMillesime.get(first)! : null;
    population = {
      population: pLast, year: last,
      population_before: pFirst, year_before: pFirst ? first : null,
      change_pct: pFirst ? Math.round(((pLast - pFirst) / pFirst) * 1000) / 10 : null,
      source: "Insee, population municipale (via SSMSI)",
    };
  }

  // Moyenne France : somme des régions (nombre / population ou logements).
  const regionRows = await tabular(RID.delinquanceRegion, { annee__exact: String(year), indicateur__in: CRIME_INDICATORS.map((i) => i.key).join(",") }).catch(() => [] as Row[]);
  const franceRate = (indicator: string, per: "habitants" | "logements") => {
    const rs = regionRows.filter((r) => r.indicateur === indicator);
    const n = rs.reduce((s, r) => s + (num(r.nombre) ?? 0), 0);
    const d = rs.reduce((s, r) => s + (num(per === "logements" ? r.insee_log : r.insee_pop) ?? 0), 0);
    return n > 0 && d > 0 ? (n / d) * 1000 : null;
  };

  const items: CrimeItem[] = CRIME_INDICATORS.map((ind) => {
    const cur = rows.find((r) => r.indicateur === ind.key && num(r.annee) === year);
    const before = rows.find((r) => r.indicateur === ind.key && num(r.annee) === yearBefore);
    const diffused = cur?.est_diffuse === "diff";
    return {
      label: ind.label,
      per: ind.per,
      diffused,
      count: diffused ? num(cur?.nombre) : null,
      rate: diffused ? num(cur?.taux_pour_mille) : null,
      france_rate: franceRate(ind.key, ind.per),
      rate_before: before?.est_diffuse === "diff" ? num(before?.taux_pour_mille) : null,
      year_before: before ? yearBefore : null,
    };
  });

  return { crime: { year, items, source: "SSMSI, ministère de l'Intérieur (délinquance enregistrée)" }, population };
}

// ---------------------------------------------------------------------------
// Niveau de vie médian (Filosofi)
// ---------------------------------------------------------------------------

export type IncomeData = { median: number; year: number; france_median: number | null; scope: "commune" | "ville"; source: string };

export async function fetchIncome(insee: string): Promise<IncomeData | null> {
  const code = parentCommune(insee); // pas de données par arrondissement
  const [rows, france] = await Promise.all([
    tabular(RID.niveauVieCommune, { geocode_commune__exact: code }),
    tabular(RID.niveauVieFrance, { geocode_country__exact: "FR_TOT" }).catch(() => [] as Row[]),
  ]);
  const latest = rows.filter((r) => num(r.valeur) != null).sort((a, b) => (num(b.annee) ?? 0) - (num(a.annee) ?? 0))[0];
  if (!latest) return null;
  const fr = france.sort((a, b) => (num(b.annee) ?? 0) - (num(a.annee) ?? 0))[0];
  return {
    median: num(latest.valeur)!,
    year: num(latest.annee) ?? 0,
    france_median: num(fr?.valeur),
    scope: code === insee ? "commune" : "ville",
    source: "Insee, Filosofi (niveau de vie médian par personne)",
  };
}

// ---------------------------------------------------------------------------
// Logements vacants du parc privé (LOVAC)
// ---------------------------------------------------------------------------

export type VacancyData = { vacant: number; vacant_long: number | null; private_stock: number | null; pct: number | null; source: string };

export async function fetchVacancy(insee: string): Promise<VacancyData | null> {
  const col = await codeColumn(RID.lovacCommune, "CODGEO_26");
  const suffix = col.replace(/^CODGEO_/i, "");
  const parts = arrondissements(insee);
  const rows = parts
    ? await tabular(RID.lovacCommune, { [`${col}__in`]: parts.join(",") })
    : await tabular(RID.lovacCommune, { [`${col}__exact`]: insee });
  if (!rows.length) return null;
  // Colonnes datées (pp_vacant_26, ff_pp_total_25…) : on prend la plus récente disponible.
  const latestKey = (prefix: string) => {
    const keys = Object.keys(rows[0]).filter((k) => k.startsWith(prefix) && /_\d{2}$/.test(k)).sort();
    return keys[keys.length - 1];
  };
  const sum = (key: string | undefined) => {
    if (!key) return null;
    let total = 0;
    for (const r of rows) { const v = num(r[key]); if (v == null) return null; total += v; } // « s » = secret statistique
    return total;
  };
  const vacant = sum(`pp_vacant_${suffix}`) ?? sum(latestKey("pp_vacant_") && !latestKey("pp_vacant_")!.includes("plus") ? latestKey("pp_vacant_") : undefined);
  if (vacant == null) return null;
  const vacantLong = sum(`pp_vacant_plus_2ans_${suffix}`);
  const stock = sum(latestKey("ff_pp_total_"));
  return {
    vacant,
    vacant_long: vacantLong,
    private_stock: stock,
    pct: stock ? Math.round((vacant / stock) * 1000) / 10 : null,
    source: "LOVAC, Cerema / ministère de la Transition écologique (parc privé)",
  };
}

// ---------------------------------------------------------------------------
// Taxe foncière : taux officiels de la commune + repère communal
// ---------------------------------------------------------------------------

const RID_TAX = {
  // DGFiP « Fiscalité locale des particuliers » (taux votés, par exercice).
  rates: "f48d0fcc-f732-445d-ba2d-886ec4952bce",
  // Fouage (dérivé du fichier REI de la DGFiP) : montant moyen de taxe foncière par avis.
  average: "7324f53a-a590-4674-b5f7-c3a48724a350",
};

export type PropertyTaxData = { year: number; tfb_rate: number | null; teom_rate: number | null; average_per_notice: number | null; average_year: number | null; source: string };

export async function fetchPropertyTax(insee: string): Promise<PropertyTaxData | null> {
  const code = parentCommune(insee);
  const [rates, avg] = await Promise.all([
    tabular(RID_TAX.rates, { "INSEE COM__exact": code, EXERCICE__sort: "desc", page_size: "1" }),
    tabular(RID_TAX.average, { "Code INSEE__exact": code, page_size: "1" }).catch(() => [] as Row[]),
  ]);
  const r = rates[0];
  if (!r) return null;
  const a = avg[0];
  const avgKey = a ? Object.keys(a).find((k) => /^Montant moyen par avis/i.test(k)) : undefined;
  return {
    year: num(r.EXERCICE) ?? 0,
    tfb_rate: num(r.Taux_Global_TFB),
    teom_rate: num(r.Taux_Plein_TEOM),
    average_per_notice: avgKey ? num(a![avgKey]) : null,
    average_year: avgKey ? num(avgKey.match(/(\d{4})/)?.[1]) : null,
    source: "DGFiP (taux votés) ; montant moyen par avis dérivé du fichier REI de la DGFiP",
  };
}

// ---------------------------------------------------------------------------
// Permis de construire créant des logements (Sitadel), même code postal, 24 derniers mois
// ---------------------------------------------------------------------------

const RID_SITADEL = "65a9e264-7a20-46a9-9d98-66becb817bc3";

// Certaines adresses de la base sont mal encodées (double UTF-8) : on répare ce qui peut l'être.
function cleanText(s: unknown): string {
  let t = typeof s === "string" ? s : "";
  for (let i = 0; i < 3 && /[ÂÃ]/.test(t); i++) t = Buffer.from(t, "latin1").toString("utf8");
  return t.replace(/[\u0080-\u009f\uFFFDÂÃ]/g, "").replace(/\s+/g, " ").trim();
}

export type PermitItem = { date: string; type: string; address: string; dwellings: number; floors: number | null; started: boolean };
export type PermitsData = { since: string; postal_code: string; permits: number; dwellings: number; biggest: PermitItem[]; source: string };

export async function fetchPermits(insee: string, postalCode: string): Promise<PermitsData | null> {
  if (!postalCode) return null;
  const since = new Date(Date.now() - 730 * 86400000).toISOString().slice(0, 10);
  const filters = { COMM__exact: parentCommune(insee), ADR_CODPOST_TER__exact: postalCode, DATE_REELLE_AUTORISATION__greater: since };
  const [totals, biggest] = await Promise.all([
    tabular(RID_SITADEL, { ...filters, TYPE_DAU__groupby: "", NB_LGT_TOT_CREES__sum: "", NB_LGT_TOT_CREES__count: "" }, 14000),
    tabular(RID_SITADEL, { ...filters, NB_LGT_TOT_CREES__sort: "desc", page_size: "5", columns: "TYPE_DAU,DATE_REELLE_AUTORISATION,DATE_REELLE_DOC,ADR_NUM_TER,ADR_LIBVOIE_TER,NB_LGT_TOT_CREES,NB_NIV_MAX" }, 14000),
  ]);
  const permits = totals.reduce((s, r) => s + (num(r.NB_LGT_TOT_CREES__count) ?? 0), 0);
  const dwellings = totals.reduce((s, r) => s + (num(r.NB_LGT_TOT_CREES__sum) ?? 0), 0);
  return {
    since,
    postal_code: postalCode,
    permits,
    dwellings,
    biggest: biggest.filter((r) => (num(r.NB_LGT_TOT_CREES) ?? 0) >= 5).map((r) => ({
      date: String(r.DATE_REELLE_AUTORISATION ?? ""),
      type: r.TYPE_DAU === "PC" ? "Permis de construire" : r.TYPE_DAU === "DP" ? "Déclaration préalable" : String(r.TYPE_DAU ?? ""),
      address: [cleanText(r.ADR_NUM_TER), cleanText(r.ADR_LIBVOIE_TER)].filter(Boolean).join(" "),
      dwellings: num(r.NB_LGT_TOT_CREES) ?? 0,
      floors: num(r.NB_NIV_MAX),
      started: !!r.DATE_REELLE_DOC,
    })),
    source: "Sitadel, SDES (autorisations d'urbanisme créant des logements)",
  };
}

// ---------------------------------------------------------------------------
// Fibre (ARCEP, relevé géographique des déploiements FttH, par commune / arrondissement)
// ---------------------------------------------------------------------------

const RID_FIBRE = "fbad879a-3ae3-4478-8084-5075717ea8fa";

export type FibreData = { pct: number; premises: number | null; end_of_rollout: string | null; source: string };

export async function fetchFibre(insee: string): Promise<FibreData | null> {
  const rows = await tabular(RID_FIBRE, { INSEE_COM__exact: insee, page_size: "1" });
  const r = rows[0];
  const rate = num(r?.taux_depl_commune);
  if (!r || rate == null) return null;
  return {
    pct: Math.round(rate * 1000) / 10,
    premises: num(r.locaux_commune) != null ? Math.round(num(r.locaux_commune)!) : null,
    end_of_rollout: typeof r.fin_deplt === "string" ? r.fin_deplt : null,
    source: "ARCEP, déploiements de la fibre (FttH), données fin 2025",
  };
}

// ---------------------------------------------------------------------------
// Bruit : zones de bruit des aéroports (PEB et PGS, DGAC via la Géoplateforme IGN)
// et classement sonore des voies annexé au PLU quand il est numérisé (Géoportail de l'urbanisme).
// Il n'existe pas de carte nationale du bruit routier et ferroviaire interrogeable : on le dit.
// ---------------------------------------------------------------------------

type Ring = [number, number][];
function inRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function inGeometry(lon: number, lat: number, geom: { type?: string; coordinates?: unknown } | null | undefined): boolean {
  if (!geom?.coordinates) return false;
  const polys = (geom.type === "MultiPolygon" ? geom.coordinates : geom.type === "Polygon" ? [geom.coordinates] : []) as Ring[][];
  // Un polygone = un contour extérieur + des trous éventuels (la zone B a un trou là où commence la zone A).
  return polys.some(([outer, ...holes]) => outer && inRing(lon, lat, outer) && !holes.some((h) => inRing(lon, lat, h)));
}

async function wmsFeatures(layer: string, lat: number, lon: number): Promise<Array<{ geometry?: { type?: string; coordinates?: unknown }; properties?: Row }>> {
  const d = 0.005; // une emprise trop petite renvoie une réponse vide
  const url = `https://data.geopf.fr/wms-v/ows?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS=${layer}&QUERY_LAYERS=${layer}&STYLES=&CRS=EPSG:4326&BBOX=${lat - d},${lon - d},${lat + d},${lon + d}&WIDTH=101&HEIGHT=101&I=50&J=50&INFO_FORMAT=application/json&FEATURE_COUNT=10`;
  const res = await fetch(url, { signal: AbortSignal.timeout(7000), next: { revalidate: 86400 } });
  if (!res.ok) throw new Error(`Géoplateforme ${res.status}`);
  const body = (await res.json()) as { features?: Array<{ geometry?: { type?: string; coordinates?: unknown }; properties?: Row }> };
  return (body.features ?? []).filter((f) => inGeometry(lon, lat, f.geometry));
}

export type NoiseData = {
  airport: { zone: string; airport: string; lden_min: string | null; date: string | null } | null;
  airport_aid_zone: { zone: string; airport: string } | null;
  roads: string[]; // classement sonore des voies (PLU), libellés bruts
  roads_checked: boolean;
  source: string;
};

export async function fetchNoise(lat: number, lon: number): Promise<NoiseData> {
  const [peb, pgs, gpu] = await Promise.allSettled([
    wmsFeatures("dgac_peb_plan_wmsv", lat, lon),
    wmsFeatures("dgac_pgs_plan_wmsv", lat, lon),
    fetch(`https://apicarto.ign.fr/api/gpu/info-surf?geom=${encodeURIComponent(JSON.stringify({ type: "Point", coordinates: [lon, lat] }))}`, { signal: AbortSignal.timeout(7000), next: { revalidate: 86400 } }).then((r) => (r.ok ? r.json() : null)),
  ]);
  const order = ["A", "B", "C", "D"];
  const pebZones = peb.status === "fulfilled" ? peb.value.map((f) => f.properties ?? {}) : [];
  const worst = pebZones.sort((a, b) => order.indexOf(String(a.zone)) - order.indexOf(String(b.zone)))[0];
  const pgsZone = pgs.status === "fulfilled" ? pgs.value.map((f) => f.properties ?? {})[0] : undefined;
  const gpuFeatures = gpu.status === "fulfilled" && gpu.value ? ((gpu.value as { features?: Array<{ properties?: Row }> }).features ?? []) : [];
  const roads = [...new Set(gpuFeatures.filter((f) => String(f.properties?.typeinf) === "14").map((f) => cleanText(f.properties?.libelle).replace(/\b([dlDL]) (?=[aeiouyhéèAEIOUYH])/g, "$1’")).filter(Boolean))];
  return {
    airport: worst ? { zone: String(worst.zone), airport: cleanText(worst.nom) || String(worst.code_oaci ?? ""), lden_min: worst.indldenext ? String(worst.indldenext) : null, date: worst.date_arret ? String(worst.date_arret).slice(0, 10) : null } : null,
    airport_aid_zone: pgsZone ? { zone: String(pgsZone.zone), airport: String(pgsZone.code_oaci ?? "") } : null,
    roads,
    roads_checked: gpu.status === "fulfilled" && !!gpu.value,
    source: "DGAC (plans d'exposition et de gêne sonore, via IGN) ; Géoportail de l'urbanisme (classement sonore des voies)",
  };
}

// ---------------------------------------------------------------------------
// Contexte économique (indicatif, hors score) : Banque de France (Webstat)
// ---------------------------------------------------------------------------

export type MacroSeries = { label: string; value: number; previous: number | null; period: string };
export type MacroData = { mortgage_rate: MacroSeries | null; inflation: MacroSeries | null; source: string };

async function webstatLast(dataset: string, label: string): Promise<MacroSeries | null> {
  const res = await fetch(`https://webstat.banque-france.fr/api/explore/v2.1/catalog/datasets/${dataset}`, { signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
  if (!res.ok) return null;
  const body = (await res.json()) as { metas?: { custom?: Record<string, string> } };
  const c = body.metas?.custom ?? {};
  // « avant-dernière,dernière »
  const values = String(c.series_last_two_obs_values ?? "").split(",").map((v) => num(v.trim()));
  const last = values[values.length - 1];
  if (last == null) return null;
  return { label, value: last, previous: values.length > 1 ? values[values.length - 2] : null, period: String(c.series_last_time_period_date ?? "").slice(0, 7) };
}

export async function fetchMacro(): Promise<MacroData> {
  const [rate, inflation] = await Promise.all([
    webstatLast("mir1-m-fr-b-a22hr-a-r-a-2254u6-eur-n", "Taux moyen des nouveaux crédits immobiliers").catch(() => null),
    webstatLast("hicp-m-fr-n-000000-4d0-anr", "Inflation sur un an (IPCH)").catch(() => null),
  ]);
  return { mortgage_rate: rate, inflation, source: "Banque de France (Webstat)" };
}
