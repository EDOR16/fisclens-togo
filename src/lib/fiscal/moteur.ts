/**
 * Interface commune des moteurs fiscaux et sociaux par pays.
 *
 * Les routes et les écrans appellent `moteurFiscal(pays)` et ne savent pas quel
 * pays calcule : chaque pays implémente cette interface dans
 * src/lib/fiscal/moteurs/<pays>.ts et l'inscrit dans MOTEURS ci-dessous.
 *
 * Les résultats ont deux parties :
 *   - `synthese` : des champs communs à tous les pays (TVA collectée, impôt
 *     minimum, lignes de cotisations…), que le code commun peut lire ;
 *   - `detail`   : le résultat propre au pays, tel que son moteur le produit
 *     (pour le Togo : CNSS, AMU, MFP, quatre acomptes…), que les écrans et les
 *     exports du pays affichent.
 *
 * Règle de sécurité : un moteur n'est servi que pour un pays au niveau CALCULS
 * dans le registre. Ailleurs, `moteurFiscal` lève `MoteurIndisponible`.
 */

import { calculsFiscauxAutorises, normaliserPays } from "@/lib/pays/registre";
import { lecteurParametres } from "@/lib/pays/parametres";
import { moteurTogo } from "./moteurs/togo";
import { creerMoteurBenin } from "./moteurs/benin";
import { creerMoteurCoteDIvoire } from "./moteurs/cote-divoire";
import { creerMoteurSenegal } from "./moteurs/senegal";
import { creerMoteurBurkina } from "./moteurs/burkina";
import { creerMoteurMali } from "./moteurs/mali";
import { creerMoteurNiger } from "./moteurs/niger";
import { creerMoteurGuineeBissau } from "./moteurs/guinee-bissau";
import { creerMoteurCameroun } from "./moteurs/cameroun";
import { creerMoteurGabon } from "./moteurs/gabon";
import { creerMoteurCongo } from "./moteurs/congo";
import { creerMoteurTchad } from "./moteurs/tchad";
import { creerMoteurCentrafrique } from "./moteurs/centrafrique";
import { creerMoteurGuineeEquatoriale } from "./moteurs/guinee-equatoriale";

// ─── Entrées ─────────────────────────────────────────────────────────────────

/** Toutes les dates sont au format AAAA-MM-JJ ; défaut : aujourd'hui. */
type AvecDate = { dateEffet?: string };

/**
 * Activité de l'entreprise, quand elle change un taux (IS réduit, minimum BTP,
 * VPS des écoles…). Un moteur ignore les activités qui ne changent rien chez lui.
 */
export type ActiviteFiscale =
  | "GENERAL"
  | "INDUSTRIE"
  | "ENSEIGNEMENT_PRIVE"
  | "BTP"
  | "IMMOBILIER"
  | "TELECOMS_TIC"
  | "JEUX_HASARD"
  | "PETROLE_EAU_ELECTRICITE"
  | "STATION_SERVICE_GAZ"
  | "BANQUE_ASSURANCE";

export type EntreeTva = AvecDate & {
  ventesTaxablesHt: number;
  ventesExonereesHt?: number;
  /** Ventes au taux réduit, là où il existe (9 % en Côte d'Ivoire). Refusées ailleurs. */
  ventesTauxReduitHt?: number;
  tvaDeductibleImmobilisations: number;
  tvaDeductibleBiensServices: number;
  creditReportePrecedent?: number;
  /** Prorata de déduction en % (défaut 100). */
  prorataDeductionPct?: number;
};

export type EntreeIs = AvecDate & {
  chiffreAffairesHt: number;
  totalProduits: number;
  totalCharges: number;
  reintegrationsFiscales?: number;
  deductionsFiscales?: number;
  /** Impôt dû au titre de l'exercice précédent, base des acomptes. */
  impotExercicePrecedent?: number;
  /** Produits ayant donné ou devant donner lieu à un flux financier (base du minimum au Bénin). */
  produitsEncaissables?: number;
  /** Chiffre d'affaires toutes taxes comprises (base de l'IMF en Côte d'Ivoire). */
  chiffreAffairesTtc?: number;
  /** Service des impôts de rattachement (bornes de l'IMF au Sénégal depuis la LFR 2026). */
  serviceFiscal?: "GRANDES_ENTREPRISES" | "MOYENNES_ENTREPRISES" | "AUTRES";
  /** Régime d'imposition (minimum de perception au Burkina Faso). Par défaut : réel normal. */
  regimeImposition?: "REEL_NORMAL" | "REEL_SIMPLIFIE";
  activite?: ActiviteFiscale;
};

export type EntreePaie = AvecDate & {
  salaireBrut: number;
  avantagesEnNature?: number;
  nombreChargesFamille?: number;
  activite?: ActiviteFiscale;
  /** Taux d'accident du travail propre à l'entreprise (fraction), là où il varie. */
  tauxRisquesProfessionnels?: number;
  /** Salarié exonéré de la taxe patronale sur salaires (premier emploi, stagiaire…). */
  exonereTaxePatronale?: boolean;
  /** Nombre de parts pour la réduction pour charges de famille, là où elle se calcule en parts. */
  nombreParts?: number;
  /** Personnel expatrié (taux d'impôt employeur différent en Côte d'Ivoire). */
  personnelExpatrie?: boolean;
  /** Cadre affilié au régime complémentaire de retraite (IPRES au Sénégal). */
  regimeCadre?: boolean;
  /** Conjoint sans revenus, imposé avec le salarié (TRIMF au Sénégal). */
  conjointSansRevenu?: boolean;
  /** Salaire de base catégoriel, hors indemnités (base des abattements de l'IUTS au Burkina Faso). */
  salaireBase?: number;
  /** Indemnités comprises dans salaireBrut, partiellement exonérées au Burkina Faso. */
  indemniteLogement?: number;
  indemniteFonction?: number;
  indemniteTransport?: number;
  /** Catégorie supérieure (P, A, B ou équivalent) : abattement réduit au Burkina Faso. */
  categorieSuperieure?: boolean;
  /** Salarié marié : réduction d'ITS pour le conjoint au Mali (chaque époux salarié en bénéficie). */
  marie?: boolean;
};

// ─── Résultats communs ───────────────────────────────────────────────────────

/** Résultat d'un calcul : partie commune + résultat propre au pays. */
export type Calcul<S> = { synthese: S; detail: Record<string, unknown> };

export type SyntheseTva = {
  /** Taux normal en % (18 pour 18 %). */
  tauxNormal: number;
  tvaCollectee: number;
  tvaDeductibleTotale: number;
  prorataApplique: number;
  tvaDeductibleApresProrata: number;
  creditReportePrecedent: number;
  /** Retenues et précomptes imputables (précompte marchés publics, etc.). */
  retenuesImputables: number;
  tvaNetteDue: number;
  creditReportable: number;
};

export type SyntheseIs = {
  resultatComptable: number;
  resultatFiscal: number;
  /** Taux d'IS en %. */
  tauxIs: number;
  isTheorique: number;
  /** Impôt minimum du pays (MFP au Togo, IMF ailleurs, minimum de perception…). */
  minimum: { code: string; libelle: string; montant: number };
  impotRetenu: "IS" | "MINIMUM";
  impotExigible: number;
  /** Acomptes de l'exercice, dans l'ordre ; leur nombre dépend du pays. */
  acomptes: number[];
  /** Montants dus en plus de l'impôt (redevance ORTB au Bénin…). */
  accessoires: { code: string; libelle: string; montant: number }[];
};

export type LigneCotisation = {
  code: string;
  libelle: string;
  organisme: string;
  tauxSalarial: number; // fraction
  montantSalarial: number;
  tauxPatronal: number; // fraction
  montantPatronal: number;
};

export type LigneImpotSalaire = { code: string; libelle: string; base: number; montant: number };

export type SynthesePaie = {
  salaireBrut: number;
  cotisations: LigneCotisation[];
  impots: LigneImpotSalaire[];
  totalRetenueSalariale: number;
  totalImpotsSalarie: number;
  /** Cotisations sociales patronales. */
  totalChargePatronale: number;
  /** Impôts sur les salaires à la charge de l'employeur (VPS au Bénin…). */
  impotsEmployeur: LigneImpotSalaire[];
  totalImpotsEmployeur: number;
  /** Rémunération (salaire + avantages) + cotisations patronales + impôts employeur. */
  coutTotalEmployeur: number;
  netAPayer: number;
};

/** Taux d'une cotisation sociale, sans montant. */
export type TauxCotisation = {
  code: string;
  libelle: string;
  organisme: string;
  tauxSalarial: number;
  tauxPatronal: number;
  /** Cotisation de la caisse principale de sécurité sociale (CNSS au Togo). */
  principale: boolean;
};

// ─── Interface ───────────────────────────────────────────────────────────────

export interface MoteurFiscal {
  /** Code ISO du pays. */
  pays: string;
  administrationFiscale: { nom: string; sigle: string };
  /** Impôts que ce moteur sait calculer, avec leur référence légale. */
  impots: ReadonlyArray<{ code: string; libelle: string; reference: string }>;

  tva(entree: EntreeTva): Calcul<SyntheseTva>;
  impotSocietes(entree: EntreeIs): Calcul<SyntheseIs>;
  paie(entree: EntreePaie): Calcul<SynthesePaie>;
  /** Taux des cotisations ; une cotisation propre à l'entreprise n'apparaît que si son taux est donné. */
  cotisationsSociales(dateEffet?: string, entreprise?: { tauxRisquesProfessionnels?: number }): TauxCotisation[];
}

// ─── Registre des moteurs ────────────────────────────────────────────────────

export const MOTEURS: Readonly<Record<string, MoteurFiscal>> = {
  TG: moteurTogo,
};

/**
 * Moteurs EN PRÉPARATION : écrits et testés, mais leurs paramètres ne sont pas
 * validés et le pays n'est pas au niveau CALCULS. `moteurFiscal` ne les sert
 * jamais ; seuls les tests les lisent. Une fois les paramètres validés, le
 * moteur passe dans MOTEURS (avec lecteurParametres(pays) sans `preparation`)
 * et le pays au niveau CALCULS.
 */
export const MOTEURS_EN_PREPARATION: Readonly<Record<string, MoteurFiscal>> = {
  BJ: creerMoteurBenin(lecteurParametres("BJ", { preparation: true })),
  CI: creerMoteurCoteDIvoire(lecteurParametres("CI", { preparation: true })),
  SN: creerMoteurSenegal(lecteurParametres("SN", { preparation: true })),
  BF: creerMoteurBurkina(lecteurParametres("BF", { preparation: true })),
  ML: creerMoteurMali(lecteurParametres("ML", { preparation: true })),
  NE: creerMoteurNiger(lecteurParametres("NE", { preparation: true })),
  GW: creerMoteurGuineeBissau(lecteurParametres("GW", { preparation: true })),
  CM: creerMoteurCameroun(lecteurParametres("CM", { preparation: true })),
  GA: creerMoteurGabon(lecteurParametres("GA", { preparation: true })),
  CG: creerMoteurCongo(lecteurParametres("CG", { preparation: true })),
  TD: creerMoteurTchad(lecteurParametres("TD", { preparation: true })),
  CF: creerMoteurCentrafrique(lecteurParametres("CF", { preparation: true })),
  GQ: creerMoteurGuineeEquatoriale(lecteurParametres("GQ", { preparation: true })),
};

export class MoteurIndisponible extends Error {}

/** Moteur du pays du dossier ; erreur si le pays n'a pas de calculs validés. */
export function moteurFiscal(codePays: string | null | undefined): MoteurFiscal {
  const pays = normaliserPays(codePays);
  if (!calculsFiscauxAutorises(pays.code)) {
    throw new MoteurIndisponible(`Pas de calcul fiscal pour ${pays.nom} : pack pays non validé`);
  }
  const moteur = MOTEURS[pays.code];
  if (!moteur) throw new MoteurIndisponible(`Aucun moteur fiscal pour ${pays.nom}`);
  return moteur;
}

/** Taux salarial de la caisse principale et taux salarial total (fractions). */
export function tauxSalariaux(moteur: MoteurFiscal, dateEffet?: string): { principal: number; total: number } {
  const lignes = moteur.cotisationsSociales(dateEffet);
  const principal = lignes.find((l) => l.principale)?.tauxSalarial ?? 0;
  const total = Math.round(lignes.reduce((s, l) => s + l.tauxSalarial, 0) * 1e6) / 1e6;
  return { principal, total };
}
