/**
 * Ce que FiscLens gagne : abonnements et services vendus, pour le tableau de bord de l'administrateur.
 *
 * Tout est ENCAISSÉ : paiements d'abonnement validés (au mois de validation) et ventes
 * saisies par l'administrateur (au mois de la vente). Aucune donnée d'un client n'en sort.
 */

import { DOSSIER_INTERNE, libelleMois, rangMois, type PaiementBrut } from "@/lib/admin/commercial";
import { CODES_PLAN, FORFAITS } from "@/lib/plans";

export const TYPES_VENTE = { SERVICE: "Service", ABONNEMENT: "Abonnement payé hors T-Money" } as const;
export type TypeVente = keyof typeof TYPES_VENTE;
export const MOYENS_VENTE = { ESPECES: "Espèces", TMONEY: "T-Money", FLOOZ: "Flooz", VIREMENT: "Virement", CHEQUE: "Chèque" } as const;
export type MoyenVente = keyof typeof MOYENS_VENTE;

const MONTANT_MAX = 1_000_000_000;
const VENTES_AFFICHEES = 10;

export type VenteBrute = { id: string; type: string; libelle: string; montant: number; moyen: string; dateVente: Date };
export type VenteSaisie = { type: TypeVente; libelle: string; montant: number; moyen: MoyenVente; dateVente: Date };

export type Gains = {
  periodeMois: number;
  /** false tant que la table des ventes n'existe pas dans la base */
  ventesDisponibles: boolean;
  mois: { total: number; abonnements: number; services: number };
  moisPrecedent: number;
  total: { total: number; abonnements: number; services: number };
  enAttente: { nombre: number; montant: number };
  tendance: Array<{ mois: string; abonnements: number; services: number }>;
  origine: Array<{ category: string; ca: number }>;
  dernieresVentes: Array<Omit<VenteBrute, "dateVente"> & { dateVente: string }>;
};

/** Contrôle une vente saisie. Renvoie un message en cas d'erreur. */
export function lireVente(corps: any, maintenant: Date = new Date()): VenteSaisie | string {
  const type = String(corps?.type ?? "");
  const moyen = String(corps?.moyen ?? "");
  const libelle = typeof corps?.libelle === "string" ? corps.libelle.trim() : "";
  const montant = corps?.montant;
  const jour = String(corps?.date ?? "");
  if (!Object.hasOwn(TYPES_VENTE, type)) return "Choisissez le type de vente";
  if (!Object.hasOwn(MOYENS_VENTE, moyen)) return "Choisissez le moyen de paiement";
  if (!libelle || libelle.length > 120) return "Indiquez ce qui a été vendu, en 120 caractères au plus";
  if (!Number.isInteger(montant) || montant <= 0 || montant > MONTANT_MAX) return "Indiquez un montant en FCFA, sans décimale";
  const dateVente = new Date(`${jour}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour) || Number.isNaN(dateVente.getTime()) || dateVente.toISOString().slice(0, 10) !== jour) return "Indiquez la date du paiement";
  if (dateVente > maintenant) return "La date du paiement ne peut pas être dans le futur";
  return { type: type as TypeVente, moyen: moyen as MoyenVente, libelle, montant, dateVente };
}

export function calculerGains(
  brut: { paiements: PaiementBrut[]; ventes: VenteBrute[] | null },
  periodeMois: number,
  maintenant: Date = new Date()
): Gains {
  const paiements = brut.paiements.filter((p) => p.tenantId !== DOSSIER_INTERNE);
  const attente = paiements.filter((p) => p.statut === "EN_ATTENTE");
  const entrees = [
    ...paiements
      .filter((p) => p.statut === "VALIDE")
      .map((p) => ({ service: false, origine: `Forfait ${FORFAITS[p.plan].nom}`, montant: p.montant, rang: rangMois(p.traiteLe ?? p.createdAt) })),
    ...(brut.ventes ?? []).map((v) => {
      const service = v.type !== "ABONNEMENT";
      return { service, origine: service ? "Services" : "Autres abonnements", montant: v.montant, rang: rangMois(v.dateVente) };
    }),
  ];
  const somme = (l: Array<{ montant: number }>) => l.reduce((t, x) => t + x.montant, 0);
  const bilan = (l: typeof entrees) => ({
    total: somme(l),
    abonnements: somme(l.filter((e) => !e.service)),
    services: somme(l.filter((e) => e.service)),
  });

  const actuel = rangMois(maintenant);
  const rangs = Array.from({ length: periodeMois }, (_, i) => actuel - periodeMois + 1 + i);
  const periode = entrees.filter((e) => e.rang >= rangs[0] && e.rang <= actuel);
  const origines = [...CODES_PLAN.map((c) => `Forfait ${FORFAITS[c].nom}`), "Autres abonnements", "Services"];

  return {
    periodeMois,
    ventesDisponibles: brut.ventes !== null,
    mois: bilan(entrees.filter((e) => e.rang === actuel)),
    moisPrecedent: somme(entrees.filter((e) => e.rang === actuel - 1)),
    total: bilan(entrees),
    enAttente: { nombre: attente.length, montant: somme(attente) },
    tendance: rangs.map((r) => {
      const b = bilan(periode.filter((e) => e.rang === r));
      return { mois: libelleMois(r), abonnements: b.abonnements, services: b.services };
    }),
    origine: origines.map((o) => ({ category: o, ca: somme(periode.filter((e) => e.origine === o)) })).filter((o) => o.ca > 0),
    dernieresVentes: [...(brut.ventes ?? [])]
      .sort((a, b) => b.dateVente.getTime() - a.dateVente.getTime())
      .slice(0, VENTES_AFFICHEES)
      .map(({ id, type, libelle, montant, moyen, dateVente }) => ({ id, type, libelle, montant, moyen, dateVente: dateVente.toISOString() })),
  };
}
