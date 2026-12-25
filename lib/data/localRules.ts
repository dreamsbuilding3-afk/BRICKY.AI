// Règles locales du logement pour une commune, à partir de listes officielles embarquées
// (aucun appel réseau) : zonage ABC, zone tendue (location), encadrement des loyers.
// Fichiers dans lib/data/rules/, à remplacer quand les listes sont mises à jour.
import abc from "./rules/zonage-abc.json";
import tendue from "./rules/zone-tendue.json";
import encadrement from "./rules/encadrement-loyers.json";
import { parentCommune } from "./quartier";

export type LocalRules = {
  zone_abc: { zone: "Abis" | "A" | "B1" | "B2" | "C"; source: string };
  zone_tendue: { tendue: boolean; source: string };
  rent_control: { applies: boolean; territory: string | null; valid_until: string | null; note: string | null; source: string } ;
};

const ABC_ZONES = abc.zones as Record<string, string[]>;
const TENDUE = new Set(tendue.communes as string[]);
type EncRow = { code_insee: string; territoire: string; en_vigueur_au: string; note: string };
const ENC = new Map((encadrement.communes as EncRow[]).map((r) => [r.code_insee, r]));

export function localRules(insee: string): LocalRules {
  const parent = parentCommune(insee);
  const zone = (["Abis", "A", "B1", "B2"] as const).find((z) => ABC_ZONES[z]?.includes(parent) || ABC_ZONES[z]?.includes(insee)) ?? "C";
  const enc = ENC.get(parent) ?? ENC.get(insee) ?? null;
  return {
    zone_abc: { zone, source: abc.source },
    zone_tendue: { tendue: TENDUE.has(parent) || TENDUE.has(insee), source: tendue.source },
    rent_control: {
      applies: !!enc,
      territory: enc?.territoire ?? null,
      valid_until: enc?.en_vigueur_au || null,
      note: enc?.note || null,
      source: encadrement.source,
    },
  };
}
