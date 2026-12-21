/**
 * SANCTIONS FISCALES — LIVRE DES PROCÉDURES FISCALES TOGO
 * ─────────────────────────────────────────────────────────────────────────────
 * Majorations, pénalités et amendes du Titre III du LPF (art. 108 à 146),
 * édition OTR 2025. Texte de référence : src/data/textes/tg-lpf.json.
 *
 * Ces calculs sont utilisés pour la simulation préventive : le contribuable
 * peut estimer son exposition avant un contrôle OTR.
 *
 * ⚠️ Ce module NE déclenche PAS de redressement — il calcule une exposition
 * théorique pour information. Toute décision relève de l'OTR.
 * ⚠️ Valeurs lues dans le texte, à valider par un professionnel.
 */

// ═════════════════════════════════════════════════════════════════════════════
// BARÈME (LPF édition 2025)
// ═════════════════════════════════════════════════════════════════════════════

export const BAREME_SANCTIONS_LPF = {
  /** Art. 113-1 : défaut de déclaration des résultats, amende par segment (FCFA). */
  DEFAUT_DECLARATION: {
    GRANDE_ENTREPRISE: 2_000_000,
    MOYENNE_ENTREPRISE: 1_000_000,
    TPU_DECLARATIF_OU_REEL_MOINS_60M: 300_000,
    TPU_FORFAITAIRE: 25_000,
  },
  /** Art. 113-2 : supplément en % des sommes dues, après mise en demeure de 15 jours. */
  DEFAUT_DECLARATION_MED: { DANS_LE_DELAI: 10, HORS_DELAI: 20 },
  /** Art. 115 : 10 % le premier mois, + 1 % par mois suivant, 1 000 FCFA au moins au total. */
  RETARD: { PREMIER_MOIS_PCT: 10, MOIS_SUIVANT_PCT: 1, MINIMUM: 1_000 },
  /** Art. 116 : titre non réglé 15 jours après son exigibilité ; pas de cumul avec l'art. 115. */
  TITRE_NON_REGLE_PCT: 10,
  /** Art. 117 (bonne foi) et 118 (mauvaise foi, manœuvres frauduleuses) : % des droits éludés. */
  INSUFFISANCE: {
    BONNE_FOI: { general: 20, tva: 40 },
    MAUVAISE_FOI: { general: 40, tva: 60 },
    MANOEUVRES_FRAUDULEUSES: { general: 80, tva: 80 },
  },
  /** Art. 123 : droit de communication (FCFA). */
  REFUS_COMMUNICATION: { SIMPLE: 2_000_000, APRES_MISE_EN_DEMEURE: 4_000_000 },
  /** Art. 123 : bénéficiaires effectifs, montant des dividendes annuels dans ces limites (FCFA). */
  BENEFICIAIRES_EFFECTIFS: { MINIMUM: 2_000_000, MAXIMUM: 20_000_000 },
  /** Art. 125-1 : % des sommes versées ou reçues. */
  PRETE_NOM_PCT: 50,
  /** Art. 131 : % des retenues non effectuées. */
  RETENUES_NON_EFFECTUEES_PCT: 100,
} as const;

export type SegmentContribuable = keyof typeof BAREME_SANCTIONS_LPF.DEFAUT_DECLARATION;
export type RegularisationMiseEnDemeure = keyof typeof BAREME_SANCTIONS_LPF.DEFAUT_DECLARATION_MED;
export type QualificationInsuffisance = keyof typeof BAREME_SANCTIONS_LPF.INSUFFISANCE;

const pourcentage = (base: number, pct: number) => Math.round((base * pct) / 100);

// ═════════════════════════════════════════════════════════════════════════════
// RETARD DE PAIEMENT — LPF art. 115 et 116
// ═════════════════════════════════════════════════════════════════════════════

export interface PenaliteRetard {
  /** Mois comptés : tout mois commencé compte en entier (art. 115). */
  mois: number;
  /** Part des 10 % du premier mois, portée au minimum légal s'il joue. */
  premierMois: number;
  /** Part de 1 % par mois suivant. */
  moisSuivants: number;
  /** Pénalité de l'art. 115 (premier mois + mois suivants). */
  penaliteArt115: number;
  /** Majoration de l'art. 116, zéro si aucun titre n'est resté impayé. */
  majorationArt116: number;
  /** Montant retenu : le plus élevé des deux, jamais la somme (art. 116-2). */
  total: number;
  minimumApplique: boolean;
  article: string;
}

export function calculerPenaliteRetard(
  montantDu: number,
  moisDeRetard: number,
  titreNonRegle = false
): PenaliteRetard {
  const { PREMIER_MOIS_PCT, MOIS_SUIVANT_PCT, MINIMUM } = BAREME_SANCTIONS_LPF.RETARD;
  const mois = Math.max(0, Math.ceil(moisDeRetard));
  const enRetard = montantDu > 0 && mois > 0;

  const calcul = enRetard
    ? pourcentage(montantDu, PREMIER_MOIS_PCT + MOIS_SUIVANT_PCT * (mois - 1))
    : 0;
  // Le minimum porte sur la pénalité entière, il ne s'ajoute pas à elle.
  const minimumApplique = enRetard && calcul < MINIMUM;
  const penaliteArt115 = minimumApplique ? MINIMUM : calcul;
  const moisSuivants =
    enRetard && !minimumApplique
      ? penaliteArt115 - pourcentage(montantDu, PREMIER_MOIS_PCT)
      : 0;

  const majorationArt116 =
    titreNonRegle && montantDu > 0
      ? pourcentage(montantDu, BAREME_SANCTIONS_LPF.TITRE_NON_REGLE_PCT)
      : 0;

  return {
    mois,
    premierMois: penaliteArt115 - moisSuivants,
    moisSuivants,
    penaliteArt115,
    majorationArt116,
    total: Math.max(penaliteArt115, majorationArt116),
    minimumApplique,
    article: majorationArt116 > penaliteArt115 ? "LPF art. 116" : "LPF art. 115",
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// SANCTION PAR MANQUEMENT
// ═════════════════════════════════════════════════════════════════════════════

export type TypeManquement =
  | "DECLARATION_INSUFFISANTE_BONNE_FOI"    // Art. 117 : 20 %, TVA 40 %
  | "DECLARATION_INSUFFISANTE_MAUVAISE_FOI" // Art. 118 : 40 %, TVA 60 %
  | "MANOEUVRES_FRAUDULEUSES"               // Art. 118 : 80 %
  | "RETARD_PAIEMENT"                       // Art. 115 (ou 116) : 10 % + 1 %/mois
  | "DEFAUT_DECLARATION"                    // Art. 113 : 25 000 à 2 000 000 FCFA
  | "REFUS_COMMUNICATION"                   // Art. 123 : 2 M / 4 M FCFA
  | "PRETE_NOM"                             // Art. 125-1 : 50 % des sommes
  | "DEFAUT_RETENUE_SOURCE"                 // Art. 131 : 100 % des retenues
  | "BENEFICIAIRES_EFFECTIFS";              // Art. 123 : dividendes, 2 M à 20 M FCFA

export interface CalculSanctionInput {
  type: TypeManquement;
  baseDroitsRappeles: number;              // Droits éludés ou sommes dues (FCFA)
  tva?: boolean;                           // Droits de TVA (art. 117 et 118)
  moisDeRetard?: number;                   // Nombre de mois (art. 115)
  titreNonRegle?: boolean;                 // Titre impayé 15 jours après son exigibilité (art. 116)
  segment?: SegmentContribuable;           // Obligatoire pour DEFAUT_DECLARATION (art. 113-1)
  regularisation?: RegularisationMiseEnDemeure; // Après mise en demeure de 15 jours (art. 113-2)
  apresMiseEnDemeure?: boolean;            // Refus de communiquer après mise en demeure de 7 jours (art. 123)
  sommesPreteNom?: number;                 // Sommes versées ou reçues (art. 125-1)
  montantRetenuesNonEffectuees?: number;   // Art. 131
  dividendesVerses?: number;               // Dividendes versés dans l'année (art. 123)
}

export interface CalculSanctionResult {
  type: TypeManquement;
  /** Assiette de la sanction. */
  baseImposable: number;
  majorationPct: number;
  majorationFcfa: number;
  amendeFixe: number;
  interetRetard: number;
  totalSanction: number;
  /** Droits dus + sanction (les sommes qui ne sont pas des droits n'y entrent pas). */
  totalAvecDroits: number;
  article: string;
  commentaire: string;
}

function sanctionInsuffisance(
  input: CalculSanctionInput,
  qualification: QualificationInsuffisance,
  article: string,
  libelle: string
): CalculSanctionResult {
  const base = input.baseDroitsRappeles;
  const majorationPct =
    BAREME_SANCTIONS_LPF.INSUFFISANCE[qualification][input.tva ? "tva" : "general"];
  const majoration = pourcentage(base, majorationPct);
  return {
    type: input.type,
    baseImposable: base,
    majorationPct,
    majorationFcfa: majoration,
    amendeFixe: 0,
    interetRetard: 0,
    totalSanction: majoration,
    totalAvecDroits: base + majoration,
    article,
    commentaire: `${libelle} — majoration de ${majorationPct} % des droits éludés${input.tva ? " (TVA)" : ""}`,
  };
}

export function calculerSanction(input: CalculSanctionInput): CalculSanctionResult {
  const base = input.baseDroitsRappeles;

  switch (input.type) {
    case "DECLARATION_INSUFFISANTE_BONNE_FOI":
      return sanctionInsuffisance(
        input,
        "BONNE_FOI",
        "LPF art. 117",
        "Déclaration ou versement insuffisant, inexact ou incomplet"
      );

    case "DECLARATION_INSUFFISANTE_MAUVAISE_FOI":
      return sanctionInsuffisance(input, "MAUVAISE_FOI", "LPF art. 118", "Mauvaise foi établie");

    case "MANOEUVRES_FRAUDULEUSES":
      return sanctionInsuffisance(
        input,
        "MANOEUVRES_FRAUDULEUSES",
        "LPF art. 118",
        "Manœuvres frauduleuses"
      );

    case "RETARD_PAIEMENT": {
      const p = calculerPenaliteRetard(base, input.moisDeRetard ?? 1, input.titreNonRegle);
      const parArt116 = p.majorationArt116 > p.penaliteArt115;
      const majorationFcfa = parArt116 ? p.majorationArt116 : p.premierMois;
      const interetRetard = parArt116 ? 0 : p.moisSuivants;
      return {
        type: input.type,
        baseImposable: base,
        majorationPct: BAREME_SANCTIONS_LPF.RETARD.PREMIER_MOIS_PCT,
        majorationFcfa,
        amendeFixe: 0,
        interetRetard,
        totalSanction: p.total,
        totalAvecDroits: base + p.total,
        article: p.article,
        commentaire: parArt116
          ? "Titre non réglé 15 jours après son exigibilité — majoration de 10 %"
          : `Retard de ${p.mois} mois — 10 % + 1 % par mois suivant` +
            (p.minimumApplique ? ", porté au minimum de 1 000 FCFA" : "") +
            (p.majorationArt116 > 0 ? " ; majoration de 10 % de l'art. 116 non cumulée" : ""),
      };
    }

    case "DEFAUT_DECLARATION": {
      if (!input.segment) {
        throw new Error("Le segment du contribuable est requis (LPF art. 113-1).");
      }
      const amendeFixe = BAREME_SANCTIONS_LPF.DEFAUT_DECLARATION[input.segment];
      const majorationPct = input.regularisation
        ? BAREME_SANCTIONS_LPF.DEFAUT_DECLARATION_MED[input.regularisation]
        : 0;
      const majoration = pourcentage(base, majorationPct);
      const total = amendeFixe + majoration;
      return {
        type: input.type,
        baseImposable: base,
        majorationPct,
        majorationFcfa: majoration,
        amendeFixe,
        interetRetard: 0,
        totalSanction: total,
        totalAvecDroits: base + total,
        article: input.regularisation ? "LPF art. 113-1 et 113-2" : "LPF art. 113-1",
        commentaire:
          "Défaut de déclaration des résultats — amende selon le segment du contribuable" +
          (input.regularisation === "DANS_LE_DELAI"
            ? ", + 10 % des sommes dues (régularisation dans les 15 jours de la mise en demeure)"
            : input.regularisation === "HORS_DELAI"
              ? ", + 20 % des sommes dues (au-delà des 15 jours de la mise en demeure)"
              : ""),
      };
    }

    case "REFUS_COMMUNICATION": {
      const amendeFixe = input.apresMiseEnDemeure
        ? BAREME_SANCTIONS_LPF.REFUS_COMMUNICATION.APRES_MISE_EN_DEMEURE
        : BAREME_SANCTIONS_LPF.REFUS_COMMUNICATION.SIMPLE;
      return {
        type: input.type,
        baseImposable: base,
        majorationPct: 0,
        majorationFcfa: 0,
        amendeFixe,
        interetRetard: 0,
        totalSanction: amendeFixe,
        totalAvecDroits: base + amendeFixe,
        article: "LPF art. 123",
        commentaire: input.apresMiseEnDemeure
          ? "Refus de communiquer après une mise en demeure de 7 jours — 4 000 000 FCFA"
          : "Refus de communication — 2 000 000 FCFA",
      };
    }

    case "PRETE_NOM": {
      const sommes = input.sommesPreteNom ?? 0;
      const majorationPct = BAREME_SANCTIONS_LPF.PRETE_NOM_PCT;
      const amende = pourcentage(sommes, majorationPct);
      return {
        type: input.type,
        baseImposable: sommes,
        majorationPct,
        majorationFcfa: amende,
        amendeFixe: 0,
        interetRetard: 0,
        totalSanction: amende,
        totalAvecDroits: base + amende,
        article: "LPF art. 125-1",
        commentaire:
          "Identité travestie, fictive ou prête-nom — 50 % des sommes versées ou reçues",
      };
    }

    case "DEFAUT_RETENUE_SOURCE": {
      const retenues = input.montantRetenuesNonEffectuees ?? 0;
      const majorationPct = BAREME_SANCTIONS_LPF.RETENUES_NON_EFFECTUEES_PCT;
      const amende = pourcentage(retenues, majorationPct);
      return {
        type: input.type,
        baseImposable: retenues,
        majorationPct,
        majorationFcfa: amende,
        amendeFixe: 0,
        interetRetard: 0,
        totalSanction: amende,
        totalAvecDroits: base + amende,
        article: "LPF art. 131",
        commentaire: "Amende égale au montant des retenues non effectuées (100 %)",
      };
    }

    case "BENEFICIAIRES_EFFECTIFS": {
      const dividendes = input.dividendesVerses ?? 0;
      const { MINIMUM, MAXIMUM } = BAREME_SANCTIONS_LPF.BENEFICIAIRES_EFFECTIFS;
      const amendeFixe = Math.min(MAXIMUM, Math.max(MINIMUM, Math.round(dividendes)));
      return {
        type: input.type,
        baseImposable: dividendes,
        majorationPct: 0,
        majorationFcfa: 0,
        amendeFixe,
        interetRetard: 0,
        totalSanction: amendeFixe,
        totalAvecDroits: base + amendeFixe,
        article: "LPF art. 123",
        commentaire:
          "Défaut de déclaration des bénéficiaires effectifs — amende de la société égale aux dividendes versés dans l'année, de 2 000 000 à 20 000 000 FCFA",
      };
    }
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// SIMULATION GLOBALE — Exposition totale à un contrôle OTR
// ═════════════════════════════════════════════════════════════════════════════

export interface SimulationControleInput {
  droitsRappeles: number;
  moisDeRetard: number;
  /** Absent : droits déclarés exactement (ou art. 117, al. 3), seul le retard est sanctionné. */
  qualification?: QualificationInsuffisance;
  tva?: boolean;
  titreNonRegle?: boolean;
  refusCommunication?: boolean;
  /** Refus maintenu après la mise en demeure de 7 jours (art. 123). */
  refusApresMiseEnDemeure?: boolean;
  sommesPreteNom?: number;
  montantRetenuesNonEffectuees?: number;
  defautBeneficiairesEffectifs?: boolean;
  dividendesVerses?: number;
}

export interface SimulationControleResult {
  droitsRappeles: number;
  sanctions: CalculSanctionResult[];
  totalSanctions: number;
  totalExigible: number;
}

const TYPE_PAR_QUALIFICATION: Record<QualificationInsuffisance, TypeManquement> = {
  BONNE_FOI: "DECLARATION_INSUFFISANTE_BONNE_FOI",
  MAUVAISE_FOI: "DECLARATION_INSUFFISANTE_MAUVAISE_FOI",
  MANOEUVRES_FRAUDULEUSES: "MANOEUVRES_FRAUDULEUSES",
};

export function simulerControleOTR(
  input: SimulationControleInput
): SimulationControleResult {
  const sanctions: CalculSanctionResult[] = [];

  // 1. Majoration des droits éludés (art. 117 ou 118)
  if (input.qualification) {
    sanctions.push(
      calculerSanction({
        type: TYPE_PAR_QUALIFICATION[input.qualification],
        baseDroitsRappeles: input.droitsRappeles,
        tva: input.tva,
      })
    );
  }

  // 2. Retard de paiement (art. 115, ou 116 sans cumul)
  sanctions.push(
    calculerSanction({
      type: "RETARD_PAIEMENT",
      baseDroitsRappeles: input.droitsRappeles,
      moisDeRetard: input.moisDeRetard,
      titreNonRegle: input.titreNonRegle,
    })
  );

  // 3. Refus de communication (art. 123)
  if (input.refusCommunication) {
    sanctions.push(
      calculerSanction({
        type: "REFUS_COMMUNICATION",
        baseDroitsRappeles: 0,
        apresMiseEnDemeure: input.refusApresMiseEnDemeure,
      })
    );
  }

  // 4. Prête-nom (art. 125-1)
  if (input.sommesPreteNom && input.sommesPreteNom > 0) {
    sanctions.push(
      calculerSanction({
        type: "PRETE_NOM",
        baseDroitsRappeles: 0,
        sommesPreteNom: input.sommesPreteNom,
      })
    );
  }

  // 5. Retenues à la source non effectuées (art. 131)
  if (input.montantRetenuesNonEffectuees && input.montantRetenuesNonEffectuees > 0) {
    sanctions.push(
      calculerSanction({
        type: "DEFAUT_RETENUE_SOURCE",
        baseDroitsRappeles: 0,
        montantRetenuesNonEffectuees: input.montantRetenuesNonEffectuees,
      })
    );
  }

  // 6. Bénéficiaires effectifs (art. 123) : 2 000 000 FCFA au moins, même sans dividende
  if (input.defautBeneficiairesEffectifs) {
    sanctions.push(
      calculerSanction({
        type: "BENEFICIAIRES_EFFECTIFS",
        baseDroitsRappeles: 0,
        dividendesVerses: input.dividendesVerses,
      })
    );
  }

  const totalSanctions = sanctions.reduce((s, x) => s + x.totalSanction, 0);

  return {
    droitsRappeles: input.droitsRappeles,
    sanctions,
    totalSanctions,
    totalExigible: input.droitsRappeles + totalSanctions,
  };
}
