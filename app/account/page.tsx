"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase/client";
import { deleteAllPropertyPhotos } from "../../lib/propertyPhotos";
import { AppNav } from "../../components/AppNav";

export default function AccountPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const [whiteLabel, setWhiteLabel] = useState(false);
  const [branding, setBranding] = useState({ agency_name: "", agency_tagline: "", contact_email: "" });
  const [savingBranding, setSavingBranding] = useState(false);
  const [brandingMessage, setBrandingMessage] = useState("");

  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        router.replace("/login");
        return;
      }
      setEmail(data.session.user.email ?? null);
      setCreatedAt(data.session.user.created_at ?? null);

      const { data: sub } = await supabase.rpc("get_my_subscription");
      // La marque est gérée par le titulaire du compte Agence ; ses membres l'utilisent sans la modifier.
      const allowed = Boolean(sub && typeof sub === "object" && "white_label" in sub && (sub as { white_label: boolean }).white_label && (sub as { team_role?: string | null }).team_role !== "member");
      setWhiteLabel(allowed);

      if (allowed) {
        const { data: brandRow } = await supabase.from("agency_branding").select("*").maybeSingle();
        if (brandRow) {
          setBranding({
            agency_name: brandRow.agency_name || "",
            agency_tagline: brandRow.agency_tagline || "",
            contact_email: brandRow.contact_email || "",
          });
        }
      }

      setLoading(false);
    });
  }, [router]);

  async function handleResetPassword() {
    if (!email) return;
    setMessage("");
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) {
      setMessage("Erreur : " + error.message);
    } else {
      setMessage("Email de réinitialisation envoyé à " + email + ".");
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  // Les photos du mode visite sont des fichiers (stockage), pas des lignes de la base :
  // on les efface avant le compte, sinon elles resteraient orphelines. Rangement : <user>/<bien>/<photo>.
  async function deleteVisitPhotos() {
    try {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return;
      const bucket = supabase.storage.from("visit-photos");
      const { data: folders } = await bucket.list(uid, { limit: 1000 });
      for (const folder of folders ?? []) {
        const { data: files } = await bucket.list(`${uid}/${folder.name}`, { limit: 1000 });
        const paths = (files ?? []).map((f) => `${uid}/${folder.name}/${f.name}`);
        if (paths.length) await bucket.remove(paths);
      }
      await deleteAllPropertyPhotos(uid);
    } catch {
      // Stockage indisponible : on supprime quand même le compte.
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirm.trim().toUpperCase() !== "SUPPRIMER") return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteVisitPhotos();
      const { error } = await supabase.rpc("delete_my_account");
      if (error) throw error;
      await supabase.auth.signOut();
      router.replace("/");
    } catch {
      setDeleteError("Impossible de supprimer le compte pour le moment. Reessaie dans un instant.");
      setDeleting(false);
    }
  }

  async function handleSaveBranding(event: FormEvent) {
    event.preventDefault();
    setSavingBranding(true);
    setBrandingMessage("");
    try {
      const { error } = await supabase.rpc("save_agency_branding", {
        p_agency_name: branding.agency_name,
        p_agency_tagline: branding.agency_tagline,
        p_contact_email: branding.contact_email,
      });
      if (error) throw error;
      setBrandingMessage("Marque blanche enregistrée. Vos prochains dossiers PDF utiliseront cette identité.");
    } catch {
      setBrandingMessage("Impossible d'enregistrer la marque blanche.");
    } finally {
      setSavingBranding(false);
    }
  }

  const updateBranding = (key: keyof typeof branding, value: string) => setBranding((current) => ({ ...current, [key]: value }));

  if (loading) {
    return null;
  }

  return (
    <main>
      <AppNav email={email} active="account" />
      <div className="account-page">
        <div className="account-card">
          <h1>Mon compte</h1>
          <div className="account-row">
            <span className="account-label">Email</span>
            <span className="account-value">{email}</span>
          </div>
          {createdAt && (
            <div className="account-row">
              <span className="account-label">Membre depuis</span>
              <span className="account-value">
                {new Date(createdAt).toLocaleDateString("fr-FR")}
              </span>
            </div>
          )}
          <div className="account-actions">
            <button type="button" className="secondary-button" onClick={handleResetPassword}>
              Réinitialiser le mot de passe
            </button>
            <a href="/pricing" className="secondary-button" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }}>
              Gérer mon abonnement
            </a>
            <button type="button" className="secondary-button account-logout" onClick={handleLogout}>
              Se déconnecter
            </button>
          </div>
          {message ? <p className="account-message">{message}</p> : null}
        </div>

        {whiteLabel && (
          <div className="account-card" style={{ marginTop: 20 }}>
            <h1>Marque blanche (Agence)</h1>
            <p className="empty-note" style={{ marginBottom: 20 }}>Personnalisez l&apos;identité affichée sur les dossiers PDF envoyés à vos clients.</p>
            <form onSubmit={handleSaveBranding} className="form-grid" style={{ gridTemplateColumns: "1fr" }}>
              <label>Nom de l&apos;agence<input value={branding.agency_name} onChange={(e) => updateBranding("agency_name", e.target.value)} placeholder="Immobilier Martinique Invest" /></label>
              <label>Accroche (optionnel)<input value={branding.agency_tagline} onChange={(e) => updateBranding("agency_tagline", e.target.value)} placeholder="Votre partenaire investissement locatif" /></label>
              <label>Email de contact<input type="email" value={branding.contact_email} onChange={(e) => updateBranding("contact_email", e.target.value)} placeholder="contact@monagence.fr" /></label>
              <button className="primary-button" style={{ marginTop: 12 }} disabled={savingBranding}>{savingBranding ? "Enregistrement…" : "Enregistrer la marque blanche →"}</button>
              {brandingMessage && <p className="account-message">{brandingMessage}</p>}
            </form>
          </div>
        )}

        <div className="account-card account-card-danger" style={{ marginTop: 20 }}>
          <h1>Supprimer mon compte</h1>
          <p className="account-danger-note">
            Cette action est definitive : votre compte, vos biens analyses, vos alertes et toutes vos donnees associees seront supprimes immediatement. Elle ne peut pas etre annulee.
          </p>
          <div className="form-grid" style={{ gridTemplateColumns: "1fr" }}>
            <label>
              Tape SUPPRIMER pour confirmer
              <input value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} placeholder="SUPPRIMER" />
            </label>
          </div>
          <div className="account-actions">
            <button
              type="button"
              className="danger-button"
              disabled={deleteConfirm.trim().toUpperCase() !== "SUPPRIMER" || deleting}
              onClick={handleDeleteAccount}
            >
              {deleting ? "Suppression…" : "Supprimer definitivement mon compte"}
            </button>
          </div>
          {deleteError ? <div className="error-box">{deleteError}</div> : null}
        </div>
      </div>
    </main>
  );
}
