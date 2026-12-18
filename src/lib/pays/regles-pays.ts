/**
 * Règles fiscales et sociales enregistrées pour un pays, en consultation.
 *
 * Ce module ne calcule AUCUN impôt : il met en forme les paramètres datés de
 * `parametres.ts` (taux, montants, barèmes, références légales) et les impôts
 * déclarés par le moteur du pays, pour que l'utilisateur voie les règles de
 * son pays et leur statut de validation. Les calculs restent réservés aux pays
 * au niveau CALCULS (voir `calculsFiscauxAutorises`).
 */

import { PARAMETRES, type ParametreDate, type Tranche } from "@/lib/pays/parametres";
import { normaliserPays, type Pays } from "@/lib/pays/registre";
import { MOTEURS, MOTEURS_EN_PREPARATION } from "@/lib/fiscal/moteur";

export type CategorieRegle =
  | "TVA"
  | "IMPOT_SOCIETES"
  | "IMPOT_SALAIRES"
  | "COTISATIONS_SOCIALES"
  | "TAXES_EMPLOYEUR"
  | "AUTRES";

export const LIBELLES_CATEGORIES: Record<CategorieRegle, string> = {
  TVA: "Taxe sur la valeur ajoutée",
  IMPOT_SOCIETES: "Impôt sur les sociétés et minimum d'imposition",
  IMPOT_SALAIRES: "Impôt sur les salaires",
  COTISATIONS_SOCIALES: "Cotisations sociales",
  TAXES_EMPLOYEUR: "Taxes et contributions à la charge de l'employeur",
  AUTRES: "Autres impôts, retenues et seuils",
};

const ORDRE_CATEGORIES: CategorieRegle[] = [
  "TVA",
  "IMPOT_SOCIETES",
  "IMPOT_SALAIRES",
  "COTISATIONS_SOCIALES",
  "TAXES_EMPLOYEUR",
  "AUTRES",
];

const PREFIXES: Array<[RegExp, CategorieRegle]> = [
  [/^TVA_/, "TVA"],
  [/^(IS_|IMPOT_MINIMUM_|MFP_)/, "IMPOT_SOCIETES"],
  [/^(IRPP_|ITS_|IUTS_|IR_|IP_|RAV_|TDL_|TCS_|TRIMF_|RICF_|CFC_SALARIALE|CENTIMES_ADDITIONNELS)/, "IMPOT_SALAIRES"],
  [/^(CNSS_|CNPS_|INPS_|IPRES_|CSS_|AMU_|CAMU_|CNAMGS_|INSS_|FONDS_PROTECTION_TRAVAILLEUR_)/, "COTISATIONS_SOCIALES"],
  [/^(VPS_|TAXE_|CFCE_|FNE_|FNH_|TUS_|CONTRIBUTION_|CFC_PATRONALE|ANPE_|TPA_)/, "TAXES_EMPLOYEUR"],
];

export function categorieDe(cle: string): CategorieRegle {
  for (const [motif, categorie] of PREFIXES) if (motif.test(cle)) return categorie;
  return "AUTRES";
}

/** Sigles gardés en majuscules ; les autres mots passent en minuscules. */
const SIGLES = new Set([
  "TVA", "IS", "MFP", "IRPP", "ITS", "IUTS", "IR", "IP", "RAV", "TDL", "TCS", "TRIMF", "RICF", "CFC", "CFCE",
  "CNSS", "CNPS", "INPS", "IPRES", "CSS", "AMU", "CAMU", "CNAMGS", "INSS", "AMO", "SMIG", "VPS", "FNE", "FNH",
  "TUS", "ANPE", "TPA", "TPU", "BIC", "NIF", "RSR", "RSNR", "ORTB", "TFPB", "FPC", "AT", "PF", "BTP",
]);

const MOTS: Record<string, string> = {
  TAUX: "taux", NORMAL: "normal", REDUIT: "réduit", MAJORE: "majoré", PLAFOND: "plafond", PLANCHER: "plancher",
  BAREME: "barème", ANNUEL: "annuel", MENSUEL: "mensuel", MENSUELLE: "mensuelle", SALARIALE: "part salariale",
  SALARIAL: "part salariale", PATRONALE: "part patronale", PATRONAL: "part patronale", ABATTEMENT: "abattement",
  FRAIS: "frais", PRO: "professionnels", PRESTATIONS: "prestations", FAMILIALES: "familiales", RETRAITE: "retraite",
  PENSION: "pension", ACCIDENT: "accidents", TRAVAIL: "du travail", RISQUES: "risques", PROFESSIONNELS: "professionnels",
  MINIMUM: "minimum", MAXIMUM: "maximum", MIN: "minimum", MAX: "maximum", IMPOT: "impôt", NOMBRE: "nombre",
  ACOMPTES: "acomptes", ACOMPTE: "acompte", SEUIL: "seuil", REDUCTION: "réduction", FAMILLE: "famille",
  ENFANTS: "enfants", ENFANT: "enfant", PAR: "par", CHARGE: "charge", CHARGES: "charges", PARTS: "parts",
  DEMI: "demi", PART: "part", FORFAIT: "forfait", PREMIERE: "première", TRANCHE: "tranche", MARIE: "marié",
  POINTS: "points", AVANTAGES: "avantages", NATURE: "en nature", DEDUCTIBLE: "déductible", CADRES: "cadres",
  GENERAL: "régime général", FRANCHISE: "franchise", FONCTION: "fonction", LOGEMENT: "logement",
  TRANSPORT: "transport", MATERNITE: "maternité", GROUPE: "groupe", ENSEIGNEMENT: "enseignement", PRIVE: "privé",
  CONTRIBUTION: "contribution", DEVELOPPEMENT: "développement", SOCIAL: "social", NATIONALE: "nationale",
  FORFAITAIRE: "forfaitaire", EMPLOYEURS: "employeurs", EMPLOYEUR: "employeur", EXPATRIE: "expatrié",
  APPRENTISSAGE: "apprentissage", EMPLOI: "emploi", JEUNES: "jeunes", FONDS: "fonds", PROTECTION: "protection",
  TRAVAILLEUR: "travailleur", CENTIMES: "centimes", ADDITIONNELS: "additionnels", PERCEPTION: "perception",
  SIMPLIFIE: "régime simplifié", STATIONS: "stations", GAZ: "gaz", AUTRES: "autres", GRANDES: "grandes",
  MOYENNES: "moyennes", ENTREPRISES: "entreprises", BANQUE: "banque", ASSURANCE: "assurance",
  IMMOBILIER: "immobilier", INDUSTRIE: "industrie", PETROLE: "pétrole", EAU: "eau", ELECTRICITE: "électricité",
  PREMIER: "premier", FRACTION: "fraction", SECOND: "second", DIVISEUR: "diviseur", ARRONDI: "arrondi",
  BASE: "base", PATENTE: "patente", REVENDEUR: "revendeur", TISSUS: "tissus", PRELEVEMENT: "prélèvement",
  CARTE: "carte", SANS: "sans", AVEC: "avec", ATTESTATION: "attestation", REDEVANCE: "redevance", JUIN: "juin",
  MARS: "mars", RETENUE: "retenue", LOYERS: "loyers", COMMERCE: "commerce", PRODUCTION: "production",
  SERVICES: "services", EXONERATION: "exonération", PARCELLE: "parcelle", ABATTRE: "abattre",
  DERRAMA: "derrama", TAXE: "taxe", ET: "et",
};

/** Libellé lisible tiré de la clé, ex. « TVA_TAUX_NORMAL » → « TVA · taux normal ». */
export function libelleCle(cle: string): string {
  const mots = cle.split("_");
  const tete: string[] = [];
  const reste: string[] = [];
  mots.forEach((m, i) => {
    if (reste.length === 0 && SIGLES.has(m)) tete.push(m);
    else if (m.length === 1) reste.push(m === "A" && mots[i + 1] === "ABATTRE" ? "à" : m);
    else reste.push(SIGLES.has(m) ? m : MOTS[m] ?? m.toLowerCase());
  });
  if (tete.length === 0) {
    const phrase = reste.join(" ");
    return phrase.charAt(0).toUpperCase() + phrase.slice(1);
  }
  return reste.length ? `${tete.join(" ")} · ${reste.join(" ")}` : tete.join(" ");
}

const nombreFr = (n: number, decimales = 0) =>
  n.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: decimales }).replace(/\u202f/g, " ");

const pourcent = (t: number) => `${nombreFr(Math.round(t * 1e6) / 1e4, 4)} %`;

function montant(n: number, monnaie: string): string {
  return `${nombreFr(n)} ${monnaie === "XAF" || monnaie === "XOF" ? "F CFA" : monnaie}`;
}

/** Valeur mise en forme : taux en %, montants en F CFA, barèmes tranche par tranche. */
export function valeurAffichee(p: ParametreDate, monnaie: string): string {
  const v = p.valeur;
  if (Array.isArray(v)) {
    const fmt = (x: number) => (p.unite === "BAREME_TAUX" ? pourcent(x) : montant(x, monnaie));
    let precedent = 0;
    return (v as Tranche[])
      .map((t) => {
        const texte =
          t.jusqua === null
            ? `au-delà de ${montant(precedent, monnaie)} : ${fmt(t.valeur)}`
            : `jusqu'à ${montant(t.jusqua, monnaie)} : ${fmt(t.valeur)}`;
        if (t.jusqua !== null) precedent = t.jusqua;
        return texte;
      })
      .join(" ; ");
  }
  switch (p.unite) {
    case "TAUX":
      return pourcent(v);
    case "MONTANT":
      return montant(v, monnaie);
    default:
      return nombreFr(v, 4);
  }
}

export type LigneRegle = {
  cle: string;
  libelle: string;
  valeur: string;
  debut: string;
  fin: string | null;
  reference: string;
  /** Nom de la personne qui a validé la valeur ; null = à valider. */
  validePar: string | null;
  /** La période commence après la date de consultation. */
  aVenir: boolean;
};

export type ReglesPays = {
  pays: Pick<Pays, "code" | "nom" | "zone" | "monnaie" | "niveau">;
  date: string;
  administrationFiscale: { nom: string; sigle: string } | null;
  impots: ReadonlyArray<{ code: string; libelle: string; reference: string }>;
  /** Les calculs sont-ils servis pour ce pays ? */
  calculsActifs: boolean;
  nombreRegles: number;
  nombreValidees: number;
  categories: Array<{ code: CategorieRegle; libelle: string; lignes: LigneRegle[] }>;
};

/**
 * Règles d'un pays en vigueur à `date` (AAAA-MM-JJ), plus celles qui entreront
 * en vigueur plus tard. Aucune valeur n'est calculée ni complétée.
 */
export function reglesDuPays(
  code: string | null | undefined,
  date: string,
  source: ReadonlyArray<ParametreDate> = PARAMETRES
): ReglesPays {
  const pays = normaliserPays(code);
  const moteur = MOTEURS[pays.code] ?? MOTEURS_EN_PREPARATION[pays.code] ?? null;

  const retenues = source
    .filter((p) => p.pays === pays.code && (p.fin === null || p.fin >= date))
    .sort((a, b) => a.cle.localeCompare(b.cle) || a.debut.localeCompare(b.debut));

  const parCategorie = new Map<CategorieRegle, LigneRegle[]>();
  for (const p of retenues) {
    const cat = categorieDe(p.cle);
    const ligne: LigneRegle = {
      cle: p.cle,
      libelle: libelleCle(p.cle),
      valeur: valeurAffichee(p, pays.monnaie),
      debut: p.debut,
      fin: p.fin,
      reference: p.reference,
      validePar: p.validePar,
      aVenir: p.debut > date,
    };
    parCategorie.set(cat, [...(parCategorie.get(cat) ?? []), ligne]);
  }

  return {
    pays: { code: pays.code, nom: pays.nom, zone: pays.zone, monnaie: pays.monnaie, niveau: pays.niveau },
    date,
    administrationFiscale: moteur?.administrationFiscale ?? null,
    impots: moteur?.impots ?? [],
    calculsActifs: pays.niveau === "CALCULS",
    nombreRegles: retenues.length,
    nombreValidees: retenues.filter((p) => p.validePar).length,
    categories: ORDRE_CATEGORIES.filter((c) => parCategorie.has(c)).map((c) => ({
      code: c,
      libelle: LIBELLES_CATEGORIES[c],
      lignes: parCategorie.get(c)!,
    })),
  };
}
