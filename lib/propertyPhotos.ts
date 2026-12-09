import { supabase } from "./supabase/client";

// Photo d'un bien choisie par le client (« Mes biens »).
// Stockage privé `property-photos`, une photo par bien : <user>/<bien>.jpg
// (migration supabase/migrations/20261209100000_photos_biens.sql).
const BUCKET = "property-photos";

const pathFor = (userId: string, propertyId: string) => `${userId}/${propertyId}.jpg`;

/** Réduit la photo (1600 px max, JPEG) avant l'envoi ; renvoie le fichier tel quel s'il n'est pas lisible. */
async function compress(file: File, max = 1600): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b ?? file), "image/jpeg", 0.84));
  } catch {
    return file;
  }
}

/** Liens temporaires (1 h) des photos de l'utilisateur, par id de bien. Vide si le stockage n'est pas activé. */
export async function loadPropertyPhotos(userId: string): Promise<Record<string, string>> {
  try {
    const bucket = supabase.storage.from(BUCKET);
    const { data: files, error } = await bucket.list(userId, { limit: 1000 });
    if (error || !files?.length) return {};
    const paths = files.filter((f) => f.name.endsWith(".jpg")).map((f) => `${userId}/${f.name}`);
    if (!paths.length) return {};
    const { data: urls } = await bucket.createSignedUrls(paths, 3600);
    const out: Record<string, string> = {};
    (urls ?? []).forEach((u: { path: string | null; signedUrl: string | null }) => {
      if (u.path && u.signedUrl) out[u.path.slice(userId.length + 1, -4)] = u.signedUrl;
    });
    return out;
  } catch {
    return {};
  }
}

/** Envoie (ou remplace) la photo d'un bien. Renvoie le lien temporaire, ou une erreur lisible. */
export async function uploadPropertyPhoto(userId: string, propertyId: string, file: File): Promise<{ url?: string; error?: string }> {
  if (!file.type.startsWith("image/")) return { error: "Choisissez une image (JPEG, PNG ou WebP)." };
  const blob = await compress(file);
  if (blob.size > 5 * 1024 * 1024) return { error: "Photo trop lourde (5 Mo maximum)." };
  const bucket = supabase.storage.from(BUCKET);
  const path = pathFor(userId, propertyId);
  const { error } = await bucket.upload(path, blob, { contentType: "image/jpeg", upsert: true, cacheControl: "3600" });
  if (error) return { error: "La photo ne peut pas encore être enregistrée (stockage pas encore activé)." };
  const { data } = await bucket.createSignedUrl(path, 3600);
  return data?.signedUrl ? { url: data.signedUrl } : { error: "Photo enregistrée, mais impossible de l'afficher pour l'instant." };
}

export async function removePropertyPhoto(userId: string, propertyId: string): Promise<boolean> {
  const { error } = await supabase.storage.from(BUCKET).remove([pathFor(userId, propertyId)]);
  return !error;
}

/** Supprime toutes les photos de biens de l'utilisateur (suppression du compte). */
export async function deleteAllPropertyPhotos(userId: string): Promise<void> {
  try {
    const bucket = supabase.storage.from(BUCKET);
    const { data: files } = await bucket.list(userId, { limit: 1000 });
    const paths = (files ?? []).map((f) => `${userId}/${f.name}`);
    if (paths.length) await bucket.remove(paths);
  } catch {
    // stockage indisponible : rien à effacer
  }
}
