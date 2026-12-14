"use client";

import { authFetch } from "@/lib/api-client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { calculsFiscauxAutorises, normaliserPays, paysSelectionnables } from "@/lib/pays/registre";
import { SYSTEMES_COMPTABLES, SEUILS_SMT, LIBELLES_CATEGORIE_SMT, categorieSmt, normaliserSysteme, type SystemeComptable } from "@/lib/systeme-comptable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Building2, FileText, CheckCircle2, ShieldCheck,
  Save, RefreshCw, Landmark, Phone, MapPin, Hash, Sparkles
} from "lucide-react";

type TenantProfile = {
  id: string;
  name: string;
  regime: "REEL_NORMAL" | "RSI" | "TPU";
  systemeComptable?: SystemeComptable;
  nif: string | null;
  rccm: string | null;
  cnssNumber: string | null;
  centreFiscal: string | null;
  formeJuridique: string | null;
  secteurActivite: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  plan: string;
  exerciceOuvert: boolean;
};

const CENTRES_FISCAUX_TOGO = [
  "DPME Lomé (Direction des Petites et Moyennes Entreprises)",
  "DGE Lomé (Direction des Grandes Entreprises)",
  "DPI Golfe 1 (Bè - Grand Marché)",
  "DPI Golfe 2 (Hédzranawoé - Tokoin)",
  "DPI Golfe 3 & 4 (Amoutivé - Hanoukopé)",
  "DPI Golfe 5 & 7 (Aflao Gakli - Sagbado)",
  "DPI Agoè-Nyivé (Agoè Centre - Legbassito)",
  "Division Régionale Maritime (Tsévié)",
  "Division Régionale des Plateaux (Atakpamé - Kpalimé)",
  "Division Régionale Centrale (Sokodé)",
  "Division Régionale de la Kara (Kara)",
  "Division Régionale des Savanes (Dapaong)",
];

const FORMES_JURIDIQUES = [
  { value: "SARL", label: "Société à Responsabilité Limitée (SARL / SARL U)" },
  { value: "SAS", label: "Société par Actions Simplifiée (SAS / SASU)" },
  { value: "SA", label: "Société Anonyme (SA)" },
  { value: "EI", label: "Entreprise Individuelle (Établissement - CFE)" },
  { value: "SNC", label: "Société en Nom Collectif (SNC)" },
  { value: "GIE", label: "Groupement d'Intérêt Économique (GIE)" },
  { value: "CABINET", label: "Société d'Expertise Comptable / Avocats" },
];

const SECTEURS_ACTIVITE = [
  "Commerce général & Distribution",
  "Prestations de services & Conseil",
  "BTP & Génie Civil",
  "Technologies, Informatique & Télécoms",
  "Industrie manufacturière & Transformation",
  "Agroalimentaire & Agriculture",
  "Santé & Pharmacie",
  "Transport & Logistique",
  "Hôtellerie, Restauration & Tourisme",
  "Énergie & Énergies Renouvelables",
];

export default function ParametresEntreprisePage() {
  const { refreshSession } = useAuth();
  const [profile, setProfile] = useState<TenantProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Formulaire éditable
  const [form, setForm] = useState({
    name: "",
    regime: "REEL_NORMAL" as "REEL_NORMAL" | "RSI" | "TPU",
    systemeComptable: "NORMAL" as SystemeComptable,
    pays: "TG",
    nif: "",
    rccm: "",
    cnssNumber: "",
    centreFiscal: "DPME Lomé (Direction des Petites et Moyennes Entreprises)",
    formeJuridique: "SARL",
    secteurActivite: "Commerce général & Distribution",
    phone: "",
    address: "",
    city: "Lomé",
  });

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await authFetch("/api/v1/tenant/profile");
      if (!res.ok) throw new Error("Impossible de charger la fiche entreprise");
      const data = await res.json();
      setProfile(data.tenant);
      setForm({
        name: data.tenant.name || "",
        regime: data.tenant.regime || "REEL_NORMAL",
        systemeComptable: normaliserSysteme(data.tenant.systemeComptable),
        pays: normaliserPays(data.tenant.pays).code,
        nif: data.tenant.nif || "",
        rccm: data.tenant.rccm || "",
        cnssNumber: data.tenant.cnssNumber || "",
        centreFiscal: data.tenant.centreFiscal || (normaliserPays(data.tenant.pays).code === "TG" ? "DPME Lomé (Direction des Petites et Moyennes Entreprises)" : ""),
        formeJuridique: data.tenant.formeJuridique || "SARL",
        secteurActivite: data.tenant.secteurActivite || "Commerce général & Distribution",
        phone: data.tenant.phone || "",
        address: data.tenant.address || "",
        city: data.tenant.city || (normaliserPays(data.tenant.pays).code === "TG" ? "Lomé" : ""),
      });
    } catch (err) {
      toast.error("Erreur lors de la récupération des données de l'entreprise");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await authFetch("/api/v1/tenant/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 403) throw new Error("Seul le gérant ou le cabinet peut modifier la fiche entreprise.");
        if (res.status === 422) throw new Error("Certains champs sont invalides (le nom doit faire au moins 2 caractères).");
        throw new Error(data.message || "Erreur de mise à jour");
      }

      setProfile(data.tenant);
      // Le nom du dossier est aussi affiché dans le menu et les en-têtes : on recharge la session.
      await refreshSession();
      toast.success("Fiche entreprise enregistrée.");
    } catch (err: any) {
      toast.error(err.message || "Erreur lors de la sauvegarde");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center p-6">
        <div className="flex items-center gap-3 font-mono text-sm text-muted-foreground">
          <RefreshCw className="h-5 w-5 animate-spin text-primary" />
          Chargement de la Fiche CFE / OTR...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* ── En-tête chapitre ── */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h2
            className="chapter-heading text-2xl mb-1"
            style={{ fontFamily: "var(--font-hand), cursive", color: "hsl(var(--foreground))" }}
          >
            Fiche d'Immatriculation Fiscale CFE & OTR
          </h2>
          <p className="font-mono text-xs text-muted-foreground tracking-widest uppercase mt-3">
            Carte Unique de Création d'Entreprise · République Togolaise
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="stamp-badge" style={{ borderColor: "hsl(var(--primary))", color: "hsl(var(--primary))" }}>
            CONFORME CFE / OTR
          </div>
        </div>
      </div>

      {/* ── Aperçu "CARTE UNIQUE DE CRÉATION D'ENTREPRISE" (Style Institutionnel Togolais) ── */}
      <div
        className="receipt p-6 md:p-8 rounded-xl relative overflow-hidden"
        style={{
          border: "2px solid hsl(var(--foreground))",
          background: "linear-gradient(135deg, hsl(var(--card)) 0%, hsl(var(--muted)) 100%)",
          boxShadow: "0 10px 25px -5px rgba(11, 61, 46, 0.15)",
        }}
      >
        {/* Bandeau supérieur officiel */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b-2 border-foreground pb-4 gap-4">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-lg bg-sidebar text-sidebar-foreground flex items-center justify-center font-bold text-xl shadow-md">
              TG
            </div>
            <div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground block font-bold">
                RÉPUBLIQUE TOGOLAISE · GUICHET UNIQUE CFE
              </span>
              <h3 className="font-mono text-lg font-extrabold text-foreground">
                {form.name || "DÉNOMINATION SOCIALE"}
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs border-primary text-primary bg-success/10">
              {form.regime === "REEL_NORMAL" ? "RÉEL NORMAL (IS 27% · TVA 18%)" : form.regime === "RSI" ? "RÉGIME SIMPLIFIÉ (RSI)" : "SYNTHÉTIQUE (TPU)"}
            </Badge>
          </div>
        </div>

        {/* 3 Blocs Identifiants Majeurs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-6 font-mono">
          <div className="p-4 rounded-lg bg-card/80 border border-border shadow-sm">
            <div className="flex items-center gap-2 text-xs text-muted-foreground font-semibold mb-1">
              <Hash className="h-4 w-4 text-destructive" />
              NIF (IDENTIFIANT FISCAL OTR)
            </div>
            <div className="text-xl font-bold tracking-wider text-foreground">
              {form.nif || "NON RENSEIGNÉ"}
            </div>
            <span className="text-[10px] text-muted-foreground block mt-1">Numéro unique 10 chiffres</span>
          </div>

          <div className="p-4 rounded-lg bg-card/80 border border-border shadow-sm">
            <div className="flex items-center gap-2 text-xs text-muted-foreground font-semibold mb-1">
              <Building2 className="h-4 w-4 text-primary" />
              RCCM (REGISTRE DU COMMERCE)
            </div>
            <div className="text-base font-bold text-foreground truncate">
              {form.rccm || "NON RENSEIGNÉ"}
            </div>
            <span className="text-[10px] text-muted-foreground block mt-1">Greffe Tribunal de Lomé / Régions</span>
          </div>

          <div className="p-4 rounded-lg bg-card/80 border border-border shadow-sm">
            <div className="flex items-center gap-2 text-xs text-muted-foreground font-semibold mb-1">
              <ShieldCheck className="h-4 w-4 text-info" />
              N° EMPLOYEUR CNSS / AMU
            </div>
            <div className="text-base font-bold text-foreground">
              {form.cnssNumber || "NON RENSEIGNÉ"}
            </div>
            <span className="text-[10px] text-muted-foreground block mt-1">Sécurité Sociale & AMU (5%)</span>
          </div>
        </div>

        {/* Détails complémentaires */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs font-mono pt-4 border-t border-dashed border-foreground/20 text-muted-foreground">
          <div>
            <span className="text-[10px] uppercase block font-semibold">Forme Juridique :</span>
            <span className="font-bold text-foreground">{form.formeJuridique}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase block font-semibold">Division Fiscale OTR :</span>
            <span className="font-bold text-foreground truncate block">{form.centreFiscal?.split("(")[0]}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase block font-semibold">Secteur d'Activité :</span>
            <span className="font-bold text-foreground truncate block">{form.secteurActivite}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase block font-semibold">Ville & Téléphone :</span>
            <span className="font-bold text-foreground">{form.city} · {form.phone || "—"}</span>
          </div>
        </div>
      </div>

      {/* ── Formulaire d'Édition des Données CFE / OTR ── */}
      <form onSubmit={handleSave} className="space-y-6">
        <div
          className="receipt p-6 md:p-8 rounded-xl font-mono text-xs space-y-6"
          style={{ borderTop: "3px solid hsl(var(--primary))" }}
        >
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Landmark className="h-5 w-5 text-primary" />
            <h3 className="font-bold text-sm text-foreground uppercase tracking-wider">
              Mise à jour des informations légales & de déclaration
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Nom / Dénomination */}
            <div>
              <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                Dénomination Sociale / Nom Commercial *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                placeholder="Ex: TOGO LOGISTICS SARL"
              />
            </div>

            {/* Forme Juridique */}
            <div>
              <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                Forme Juridique (Statut CFE) *
              </label>
              <select
                value={form.formeJuridique}
                onChange={(e) => setForm({ ...form, formeJuridique: e.target.value })}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              >
                {FORMES_JURIDIQUES.map((f) => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </select>
            </div>

            {/* NIF OTR */}
            <div>
              <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                NIF — Numéro d'Identification Fiscale (OTR)
              </label>
              <input
                type="text"
                value={form.nif}
                onChange={(e) => setForm({ ...form, nif: e.target.value })}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground font-mono outline-none focus:border-primary"
                placeholder="Ex: 1001234567 (10 chiffres)"
              />
              <span className="text-[10px] text-muted-foreground mt-1 block">Attribué par l'OTR sur la Carte Unique CFE</span>
            </div>

            {/* RCCM */}
            <div>
              <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                Numéro RCCM (Registre du Commerce)
              </label>
              <input
                type="text"
                value={form.rccm}
                onChange={(e) => setForm({ ...form, rccm: e.target.value })}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground font-mono outline-none focus:border-primary"
                placeholder="Ex: TG-LFW-01-2024-B12-00456"
              />
            </div>

            {/* Numéro CNSS */}
            <div>
              <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                Numéro Employeur CNSS / AMU
              </label>
              <input
                type="text"
                value={form.cnssNumber}
                onChange={(e) => setForm({ ...form, cnssNumber: e.target.value })}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground font-mono outline-none focus:border-primary"
                placeholder="Ex: 12345-CNSS"
              />
            </div>

            {/* Pays du dossier : fixe les règles fiscales, sociales et la monnaie */}
            <div className="md:col-span-2">
              <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                Pays du dossier *
              </label>
              <select
                value={form.pays}
                onChange={(e) => {
                  const pays = e.target.value;
                  setForm({
                    ...form,
                    pays,
                    // Le centre des impôts dépend du pays : on le vide en changeant de pays.
                    centreFiscal: pays === "TG" ? "DPME Lomé (Direction des Petites et Moyennes Entreprises)" : "",
                  });
                }}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              >
                {paysSelectionnables().map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.nom} ({p.zone === "UEMOA" ? "UEMOA" : "CEMAC"}){p.niveau === "CALCULS" ? "" : " — comptabilité seulement"}
                  </option>
                ))}
              </select>
              <span className="text-[10px] text-muted-foreground mt-1 block">
                {calculsFiscauxAutorises(form.pays)
                  ? "Comptabilité SYSCOHADA, calculs et déclarations fiscales actifs."
                  : "Comptabilité SYSCOHADA active. Les calculs fiscaux de ce pays ne sont pas encore disponibles : le menu Fiscal et le calendrier fiscal sont masqués pour ce dossier."}
              </span>
            </div>

            {/* Régime Fiscal */}
            <div>
              <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                Régime d'Imposition Fiscal *
              </label>
              <select
                value={form.regime}
                onChange={(e) => setForm({ ...form, regime: e.target.value as any })}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              >
                <option value="REEL_NORMAL">Réel Normal — IS 27%, TVA 18%, Liasse SYSCOHADA complète</option>
                <option value="RSI">Régime Simplifié d'Imposition (RSI) — CA moyen</option>
                <option value="TPU">Taxe Professionnelle Unique (TPU / Synthétique)</option>
              </select>
            </div>

            {/* Système comptable (AUDCIF révisé) */}
            <div className="md:col-span-2">
              <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                Système comptable *
              </label>
              <select
                value={form.systemeComptable}
                onChange={(e) => setForm({ ...form, systemeComptable: e.target.value as SystemeComptable })}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              >
                {SYSTEMES_COMPTABLES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              <span className="text-[10px] text-muted-foreground mt-1 block">
                {SYSTEMES_COMPTABLES.find((s) => s.value === form.systemeComptable)?.description}
                {form.systemeComptable === "SMT" && (() => {
                  const c = categorieSmt(form.secteurActivite);
                  return ` Seuil pour le secteur choisi (${LIBELLES_CATEGORIE_SMT[c]}) : ${SEUILS_SMT[c].toLocaleString("fr-FR")} F CFA de chiffre d'affaires par an. Indépendant du régime fiscal ; à confirmer avec votre comptable.`;
                })()}
              </span>
            </div>

            {/* Centre des impôts de rattachement : liste OTR au Togo, saisie libre ailleurs */}
            {form.pays === "TG" ? (
            <div className="md:col-span-2">
              <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                Division / Centre des Impôts de Rattachement (OTR) *
              </label>
              <select
                value={form.centreFiscal}
                onChange={(e) => setForm({ ...form, centreFiscal: e.target.value })}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              >
                {CENTRES_FISCAUX_TOGO.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <span className="text-[10px] text-muted-foreground mt-1 block">Détermine le destinataire de vos déclarations e-Tax et acomptes provisionnels</span>
            </div>
            ) : (
              <div className="md:col-span-2">
                <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                  Centre des impôts de rattachement
                </label>
                <input
                  type="text"
                  value={form.centreFiscal}
                  onChange={(e) => setForm({ ...form, centreFiscal: e.target.value })}
                  className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                  placeholder="Ex. : centre des impôts des moyennes entreprises"
                />
              </div>
            )}

            {/* Secteur d'activité */}
            <div>
              <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                Secteur d'Activité Principal
              </label>
              <select
                value={form.secteurActivite}
                onChange={(e) => setForm({ ...form, secteurActivite: e.target.value })}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              >
                {SECTEURS_ACTIVITE.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* Téléphone T-Money / Flooz */}
            <div>
              <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                Téléphone Professionnel (Mobile Money)
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                placeholder="Ex: +228 90 XX XX XX / 99 XX XX XX"
              />
            </div>

            {/* Ville & Adresse */}
            <div>
              <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                Ville / Commune
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                placeholder="Ex: Lomé (Commune Golfe 3)"
              />
            </div>

            <div>
              <label className="block text-muted-foreground font-bold uppercase tracking-wider mb-1">
                Adresse Géographique / Quartier
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                placeholder="Ex: Boulevard du 13 Janvier, Nyékonakpoè"
              />
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-border">
            <Button
              type="submit"
              disabled={saving}
              className="gap-2 font-mono text-xs font-bold bg-sidebar text-sidebar-foreground hover:bg-primary px-6 py-2.5 rounded-full shadow-md"
            >
              {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Enregistrer la Fiche d'Immatriculation Fiscale
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
