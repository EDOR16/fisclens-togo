/**
 * Données commerciales de FiscLens pour l'espace super administrateur.
 *
 * Le chiffre d'affaires est ENCAISSÉ : seuls les paiements d'abonnement validés
 * comptent, à la date de leur validation. Un forfait attribué sans paiement
 * (STARTER est donné par défaut à l'inscription) n'est jamais compté comme une vente.
 * Les données comptables des clients ne sont pas lues ici.
 */

import { abonnementActif } from "@/lib/bibliotheque/acces";
import { CODES_PLAN, FORFAITS, revenuMensuelCatalogue, type CodePlan } from "@/lib/plans";

/** Dossier interne de FiscLens, exclu de tous les chiffres commerciaux. */
export const DOSSIER_INTERNE = "tenant-fisclens-admin";

export const PERIODES_MOIS = [6, 12, 24] as const;
export const ECHEANCE_PROCHE_JOURS = 30;

export type StatutAbonnement = "ACTIF" | "EXPIRE" | "SUR_DEVIS" | "SANS_PAIEMENT";

export type DossierBrut = { id: string; name: string; plan: CodePlan; pays: string; abonnementFin: Date | null; createdAt: Date };
export type UtilisateurBrut = {
  id: string;
  name: string;
  email: string;
  isSuperAdmin: boolean;
  createdAt: Date;
  userTenants: Array<{ role: string; tenantId: string }>;
};
export type PaiementBrut = { tenantId: string; plan: CodePlan; montant: number; statut: string; traiteLe: Date | null; createdAt: Date };

export type DossierCommercial = {
  id: string;
  nom: string;
  pays: string;
  plan: CodePlan;
  forfait: string;
  statut: StatutAbonnement;
  abonnementFin: string | null;
  joursRestants: number | null;
  totalPaye: number;
  creeLe: string;
};

export type UtilisateurCommercial = {
  id: string;
  nom: string;
  email: string;
  superAdmin: boolean;
  inscritLe: string;
  dossiers: Array<DossierCommercial & { role: string }>;
};

export type DonneesCommerciales = {
  periodeMois: number;
  indicateurs: {
    encaisseMois: number;
    encaisseMoisPrecedent: number;
    encaisseTotal: number;
    revenuMensuelActif: number;
    utilisateurs: number;
    dossiers: number;
    paiementsEnAttente: number;
    montantEnAttente: number;
  };
  statuts: Record<StatutAbonnement, number>;
  tendance: Array<{ mois: string; ca: number }>;
  parForfait: Array<{ category: string; ca: number }>;
  inscriptions: Array<{ mois: string; utilisateurs: number; dossiers: number }>;
  meilleursClients: Array<{ id: string; nom: string; forfait: string; total: number }>;
  echeances: DossierCommercial[];
  utilisateurs: UtilisateurCommercial[];
  dossiersSansUtilisateur: DossierCommercial[];
};

const MOIS_COURTS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];
const JOUR = 86_400_000;

/** Numéro de mois absolu en temps universel, qui est l'heure du Togo. */
export const rangMois = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth();
export const libelleMois = (rang: number) => `${MOIS_COURTS[rang % 12]} ${Math.floor(rang / 12)}`;

export function periodeValide(v: unknown): number {
  const n = Number(v);
  return (PERIODES_MOIS as readonly number[]).includes(n) ? n : 12;
}

export function statutAbonnement(d: { plan: CodePlan; abonnementFin: Date | null }, maintenant: Date): StatutAbonnement {
  if (abonnementActif(d.abonnementFin, maintenant)) return "ACTIF";
  if (d.abonnementFin) return "EXPIRE";
  return FORFAITS[d.plan].prixMensuel === null ? "SUR_DEVIS" : "SANS_PAIEMENT";
}

export function donneesCommerciales(
  brut: { dossiers: DossierBrut[]; utilisateurs: UtilisateurBrut[]; paiements: PaiementBrut[] },
  periodeMois: number,
  maintenant: Date = new Date()
): DonneesCommerciales {
  const clients = brut.dossiers.filter((d) => d.id !== DOSSIER_INTERNE);
  const ids = new Set(clients.map((d) => d.id));
  const paiements = brut.paiements.filter((p) => ids.has(p.tenantId));
  const valides = paiements
    .filter((p) => p.statut === "VALIDE")
    .map((p) => ({ ...p, rang: rangMois(p.traiteLe ?? p.createdAt) }));
  const attente = paiements.filter((p) => p.statut === "EN_ATTENTE");
  const somme = (l: Array<{ montant: number }>) => l.reduce((t, p) => t + p.montant, 0);

  const moisActuel = rangMois(maintenant);
  const rangs = Array.from({ length: periodeMois }, (_, i) => moisActuel - periodeMois + 1 + i);
  const dansPeriode = valides.filter((p) => p.rang >= rangs[0] && p.rang <= moisActuel);

  const paye = new Map<string, number>();
  for (const p of valides) paye.set(p.tenantId, (paye.get(p.tenantId) ?? 0) + p.montant);

  const dossiers = clients.map((d): DossierCommercial => ({
    id: d.id,
    nom: d.name,
    pays: d.pays,
    plan: d.plan,
    forfait: FORFAITS[d.plan].nom,
    statut: statutAbonnement(d, maintenant),
    abonnementFin: d.abonnementFin?.toISOString() ?? null,
    joursRestants: d.abonnementFin ? Math.ceil((d.abonnementFin.getTime() - maintenant.getTime()) / JOUR) : null,
    totalPaye: paye.get(d.id) ?? 0,
    creeLe: d.createdAt.toISOString(),
  }));
  const parId = new Map(dossiers.map((d) => [d.id, d]));

  const statuts: Record<StatutAbonnement, number> = { ACTIF: 0, EXPIRE: 0, SUR_DEVIS: 0, SANS_PAIEMENT: 0 };
  for (const d of dossiers) statuts[d.statut]++;

  const utilisateurs = brut.utilisateurs.map((u): UtilisateurCommercial => ({
    id: u.id,
    nom: u.name,
    email: u.email,
    superAdmin: u.isSuperAdmin,
    inscritLe: u.createdAt.toISOString(),
    dossiers: u.userTenants.flatMap((ut) => {
      const d = parId.get(ut.tenantId);
      return d ? [{ ...d, role: ut.role }] : [];
    }),
  }));
  const clientsUtilisateurs = brut.utilisateurs.filter((u) => !u.isSuperAdmin);
  const rattaches = new Set(brut.utilisateurs.flatMap((u) => u.userTenants.map((t) => t.tenantId)));

  const compte = (l: Array<{ createdAt: Date }>, rang: number) => l.filter((x) => rangMois(x.createdAt) === rang).length;

  return {
    periodeMois,
    indicateurs: {
      encaisseMois: somme(valides.filter((p) => p.rang === moisActuel)),
      encaisseMoisPrecedent: somme(valides.filter((p) => p.rang === moisActuel - 1)),
      encaisseTotal: somme(valides),
      revenuMensuelActif: revenuMensuelCatalogue(dossiers.filter((d) => d.statut === "ACTIF").map((d) => d.plan)).montant,
      utilisateurs: clientsUtilisateurs.length,
      dossiers: dossiers.length,
      paiementsEnAttente: attente.length,
      montantEnAttente: somme(attente),
    },
    statuts,
    tendance: rangs.map((r) => ({ mois: libelleMois(r), ca: somme(valides.filter((p) => p.rang === r)) })),
    parForfait: CODES_PLAN.map((c) => ({ category: FORFAITS[c].nom, ca: somme(dansPeriode.filter((p) => p.plan === c)) })).filter((f) => f.ca > 0),
    inscriptions: rangs.map((r) => ({ mois: libelleMois(r), utilisateurs: compte(clientsUtilisateurs, r), dossiers: compte(clients, r) })),
    meilleursClients: dossiers
      .filter((d) => d.totalPaye > 0)
      .sort((a, b) => b.totalPaye - a.totalPaye)
      .slice(0, 5)
      .map((d) => ({ id: d.id, nom: d.nom, forfait: d.forfait, total: d.totalPaye })),
    echeances: dossiers
      .filter((d) => d.statut === "ACTIF" && d.joursRestants !== null && d.joursRestants <= ECHEANCE_PROCHE_JOURS)
      .sort((a, b) => a.joursRestants! - b.joursRestants!),
    utilisateurs,
    dossiersSansUtilisateur: dossiers.filter((d) => !rattaches.has(d.id)),
  };
}
