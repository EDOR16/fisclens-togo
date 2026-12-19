/**
 * Coût d'une importation au Togo : droits et taxes perçus par la douane.
 *
 * Chaque taux vient d'un texte lu (voir `source`). Ce que les textes ne
 * disent pas n'est pas deviné : les prélèvements dont l'assiette n'est écrite
 * nulle part sont listés à part (`aConfirmer`) et n'entrent pas dans le total.
 * Aucune valeur n'a encore été validée par un professionnel togolais.
 */

import { acciseTogo } from "@/lib/bibliotheque/accises-togo";
import { ligneTec } from "@/lib/bibliotheque/douane";

type Bi = { fr: string; en: string };

export type Origine = "HORS_AFRIQUE" | "AFRIQUE_HORS_CEDEAO";
/** Véhicules de cinq ans au plus : abattements de l'article 8 de la loi de finances 2026. */
export type EtatVehicule = "ELECTRIQUE_NEUF" | "NEUF" | "1_2_ANS" | "3_5_ANS" | "PLUS_5_ANS";

export type DemandeCout = {
  code: string;
  /** Valeur en douane, en FCFA. */
  valeur: number;
  origine: Origine;
  poidsKg?: number;
  etat?: EtatVehicule;
  /** Véhicule de tourisme de 13 chevaux ou plus (accise). */
  treizeChevaux?: boolean;
  /** Produit exonéré de TVA : choix de l'utilisateur, l'annexe TVA du CGI n'étant pas reprise ici. */
  exonereTva?: boolean;
  /** Date de l'importation (AAAA-MM-JJ) ; aujourd'hui par défaut. */
  date?: string;
};

/** Dernier jour des mesures de la loi de finances 2026 reprises ici (art. 7, 8, 12 et 15). */
export const FIN_LF_2026 = "2026-12-31";

export type LigneCout = { sigle: string; libelle: Bi; taux: number | null; base: number | null; montant: number; source: string };
export type ResultatCout = {
  code: string;
  designation: string;
  valeur: number;
  valeurRetenue: number;
  lignes: LigneCout[];
  /** Droits et taxes, TVA comprise, sans l'acompte d'impôt. */
  totalTaxes: number;
  /** Acompte sur l'impôt sur les bénéfices : imputable, donc compté à part. */
  acompte: LigneCout | null;
  aPayer: number;
  aConfirmer: LigneCout[];
  notes: Bi[];
};

const TABLEAU = "Tableau des droits et taxes, portail du commerce du Togo";
const LF = (a: string) => `Loi de finances 2026, art. ${a}`;

const commence = (code: string, prefixes: string[]) => prefixes.some((p) => code.startsWith(p));
/** LF 2026, art. 9 : positions des véhicules qui ont droit à l'abattement. */
const VEHICULES = ["8702", "8703", "8704", "8716", "8701.21", "8701.22", "8701.23", "8701.24", "8701.29"];
const MOTOS_ELECTRIQUES = ["8711.60"];
export const estVehicule = (code: string) => commence(code, VEHICULES) || commence(code, MOTOS_ELECTRIQUES);
/** LF 2026, art. 12 : matériel agricole exonéré, sauf prélèvements communautaires. */
const AGRICOLE = ["8432", "8433", "8434", "8436", "8437", ...["91", "92", "93", "94", "95"].flatMap((n) => [`8701.${n}.19`, `8701.${n}.90`])];
/** LF 2026, art. 15 : engins de BTP, avantages réservés aux sociétés de BTP. */
const BTP = ["8426.20", "8429", "8430", "8474.20", "8474.31", "8474.32", "8474.80", "8479.10", "8705.10", "8705.20", "8705.40", "8705.90"];

function abattement(code: string, etat: EtatVehicule | undefined): number {
  if (commence(code, MOTOS_ELECTRIQUES)) return etat === "ELECTRIQUE_NEUF" || etat === "NEUF" ? 1 : 0;
  if (!commence(code, VEHICULES) || !etat) return 0;
  if (etat === "ELECTRIQUE_NEUF") return 1;
  // « véhicules neufs de tourisme » : position 87.03.
  if (etat === "NEUF") return code.startsWith("8703") ? 0.8 : 0.9;
  return { "1_2_ANS": 0.5, "3_5_ANS": 0.35, PLUS_5_ANS: 0 }[etat];
}

/** Renvoie null si le code n'est pas dans le tarif ou si la valeur est inutilisable. */
export function coutImportationTogo(d: DemandeCout): ResultatCout | null {
  const tarif = ligneTec(d.code);
  if (!tarif || tarif.droit === null || !Number.isFinite(d.valeur) || d.valeur <= 0) return null;
  const code = tarif.code;
  const notes: Bi[] = [];
  const enVigueur = (d.date ?? new Date().toISOString().slice(0, 10)) <= FIN_LF_2026;
  const agricole = enVigueur && commence(code, AGRICOLE);
  // Le code dit lui-même « Usagés » ou « Neufs » : un état contraire ne donne droit à rien.
  const libelle = `${tarif.contexte} ${tarif.designation}`;
  const neuf = d.etat === "NEUF" || d.etat === "ELECTRIQUE_NEUF";
  const contradiction = d.etat !== undefined && ((neuf && /Usagés/.test(libelle)) || (!neuf && /Neufs/.test(libelle)));
  const reduction = enVigueur && !contradiction ? abattement(code, d.etat) : 0;
  if (contradiction) {
    notes.push({
      fr: "L'état choisi ne correspond pas au code : le tarif réserve ce code aux véhicules d'un autre état. Aucun abattement n'est appliqué.",
      en: "The condition chosen does not match the code: the tariff keeps this code for vehicles in another condition. No reduction is applied.",
    });
  }
  const vehiculeAide = reduction > 0;
  const base = Math.round(d.valeur * (1 - reduction));
  const lignes: LigneCout[] = [];
  if (!enVigueur) {
    notes.push({
      fr: "Les taux sont ceux de 2026. Le PUA, le PNS, les abattements et les exonérations de la loi de finances 2026 s'arrêtent au 31 décembre 2026 : la loi suivante n'est pas encore reprise ici. Les avantages ne sont donc plus appliqués.",
      en: "These are the 2026 rates. The African Union and national solidarity levies, reductions and exemptions of the 2026 finance law end on 31 December 2026, and the next law is not included here yet. The benefits are therefore no longer applied.",
    });
  }
  const ajouter = (sigle: string, libelle: Bi, taux: number, assiette: number, source: string) => {
    const l = { sigle, libelle, taux, base: assiette, montant: Math.round(assiette * taux), source };
    lignes.push(l);
    return l.montant;
  };

  if (!agricole) {
    ajouter("DD", { fr: "Droit de douane", en: "Customs duty" }, tarif.droit, base, "TEC UEMOA 2022, version 4");
    ajouter("RS", { fr: "Redevance statistique", en: "Statistical fee" }, 0.01, base, TABLEAU);
  }
  ajouter("PCS", { fr: "Prélèvement communautaire de solidarité (UEMOA)", en: "WAEMU community solidarity levy" }, 0.008, base, TABLEAU);
  ajouter("PC", { fr: "Prélèvement communautaire (CEDEAO)", en: "ECOWAS community levy" }, 0.005, base, TABLEAU);
  if (d.origine === "HORS_AFRIQUE") ajouter("PUA", { fr: "Prélèvement de l'Union africaine", en: "African Union levy" }, 0.002, base, LF("7-1"));
  if (!agricole && !vehiculeAide) ajouter("PNS", { fr: "Prélèvement national de solidarité", en: "National solidarity levy" }, 0.005, base, LF("7-3"));
  const somme = () => lignes.reduce((s, l) => s + l.montant, 0);

  const accise = acciseTogo(code);
  if (accise) {
    ajouter("ACC", { fr: `Droit d'accise : ${accise.produit.fr}`, en: `Excise duty: ${accise.produit.en}` }, accise.taux, base + somme(), "CGI, art. 243 (LF 2025) et 245");
    notes.push({
      fr: "La loi nomme les produits soumis à l'accise, pas leurs codes : le rattachement de ce code est à confirmer.",
      en: "The law names the products liable to excise, not their codes: the match for this code needs confirming.",
    });
  } else if (code.startsWith("8703") && d.treizeChevaux && reduction < 1) {
    ajouter("ACC", { fr: "Droit d'accise : véhicule de tourisme de 13 chevaux ou plus", en: "Excise duty: passenger car of 13 fiscal horsepower or more" }, 0.05, base + somme(), "CGI, art. 243 (LF 2025) et 245");
  }
  if (code.startsWith("2710")) {
    notes.push({
      fr: "Produit pétrolier : un droit d'accise au litre ou au kilogramme s'ajoute (CGI, art. 241). Il n'est pas compté ici.",
      en: "Petroleum product: an excise duty per litre or kilogram is added (tax code, art. 241). It is not included here.",
    });
  }

  const sansTva = agricole || vehiculeAide || d.exonereTva === true;
  const horsTva = base + somme();
  if (!sansTva) ajouter("TVA", { fr: "Taxe sur la valeur ajoutée", en: "Value added tax" }, 0.18, horsTva, "CGI, art. 186 et 195");
  const totalTaxes = somme();

  const acompte: LigneCout | null =
    agricole || vehiculeAide
      ? null
      : {
          sigle: "BIC",
          libelle: { fr: "Acompte sur l'impôt sur les bénéfices, avec carte d'immatriculation fiscale valide", en: "Advance on income tax, with a valid tax registration card" },
          taux: 0.01,
          base: horsTva,
          montant: Math.round(horsTva * 0.01),
          source: "LPF, art. 103 (LF 2025)",
        };

  const aConfirmer: LigneCout[] = [
    { sigle: "RIV", libelle: { fr: "Redevance d'inspection et de vérification, calculée ici sur la valeur en douane", en: "Inspection and verification fee, worked out here on the customs value" }, taux: 0.0075, base: d.valeur, montant: Math.round(d.valeur * 0.0075), source: TABLEAU },
    { sigle: "RI", libelle: { fr: "Redevance informatique, par déclaration", en: "IT fee, per declaration" }, taux: null, base: null, montant: 5000, source: TABLEAU },
  ];
  if (d.poidsKg && d.poidsKg > 0) {
    const tonnes = Math.ceil(d.poidsKg / 1000); // « la tonne indivisible sur le P.B. »
    aConfirmer.push(
      { sigle: "TPI", libelle: { fr: `Taxe de protection des infrastructures, ${tonnes} t à 2 000 FCFA`, en: `Infrastructure protection tax, ${tonnes} t at 2,000 FCFA` }, taux: null, base: null, montant: tonnes * 2000, source: TABLEAU },
      { sigle: "TP", libelle: { fr: `Taxe de péage, ${tonnes} t à 200 FCFA`, en: `Toll tax, ${tonnes} t at 200 FCFA` }, taux: null, base: null, montant: tonnes * 200, source: TABLEAU }
    );
  }
  notes.push({
    fr: "Le timbre douanier (4 %) n'est pas calculé, car le tableau officiel ne dit pas sur quoi il porte. Le passage au scanner coûte 50 000 FCFA par conteneur, 10 000 par voiture ou 20 000 par camion.",
    en: "The customs stamp duty (4%) is not worked out, as the official table does not say what it applies to. Scanning costs 50,000 FCFA per container, 10,000 per car or 20,000 per lorry.",
  });

  if (vehiculeAide) {
    notes.push({
      fr: `Abattement de ${Math.round(reduction * 100)} % sur la valeur en douane, sans PNS, TVA ni acompte, du 1er janvier au 31 décembre 2026 (loi de finances 2026, art. 8).`,
      en: `${Math.round(reduction * 100)}% reduction in customs value, with no PNS, VAT or tax advance, from 1 January to 31 December 2026 (2026 finance law, art. 8).`,
    });
  }
  if (agricole) {
    notes.push({
      fr: "Matériel agricole : exonéré en 2026 des droits et taxes, sauf les prélèvements communautaires (loi de finances 2026, art. 12). Le PUA est compté parmi ces prélèvements, à confirmer.",
      en: "Farm equipment: exempt from duties and taxes in 2026, except community levies (2026 finance law, art. 12). The African Union levy is treated as one of them, to be confirmed.",
    });
  }
  if (enVigueur && code.startsWith("8507.60")) {
    notes.push({
      fr: "Les batteries neuves de motos électriques ont un abattement de 100 % en 2026 (loi de finances 2026, art. 8 et 9). Il n'est pas appliqué ici, car ce code couvre aussi d'autres batteries.",
      en: "New batteries for electric motorcycles get a 100% reduction in 2026 (2026 finance law, art. 8 and 9). It is not applied here, as this code also covers other batteries.",
    });
  }
  if (enVigueur && commence(code, BTP)) {
    notes.push({
      fr: "Engin de BTP de cinq ans au plus importé par une société de BTP : abattement de 35 à 90 %, sans PNS, TVA ni acompte en 2026 (loi de finances 2026, art. 15). Cet avantage n'est pas appliqué ici.",
      en: "Construction equipment up to five years old imported by a construction company: 35 to 90% reduction, with no PNS, VAT or tax advance in 2026 (2026 finance law, art. 15). That benefit is not applied here.",
    });
  }
  if (tarif.droitPortail !== undefined) {
    const p = Math.round(tarif.droitPortail * 100);
    notes.push({
      fr: `Le tarif CEDEAO de juin 2022, publié par le portail togolais, donne ${p} % de droit de douane. Le tarif UEMOA, plus récent, est retenu : à confirmer avec la douane.`,
      en: `The June 2022 ECOWAS tariff published on Togo's trade portal gives a ${p}% customs duty. The more recent WAEMU tariff is used here: confirm with customs.`,
    });
  }
  if (!sansTva) {
    notes.push({
      fr: "Certains produits sont exonérés de TVA par l'annexe du code général des impôts, qui n'est pas reprise ici : cochez la case si c'est le cas.",
      en: "Some products are VAT-exempt under an annex to the tax code that is not included here: tick the box if that applies.",
    });
  }
  return { code, designation: [tarif.libellePosition, tarif.contexte, tarif.designation].map((x) => x.replace(/^[-·/° ]+/, "")).filter(Boolean).join(" · "), valeur: d.valeur, valeurRetenue: base, lignes, totalTaxes, acompte, aPayer: totalTaxes + (acompte?.montant ?? 0), aConfirmer, notes };
}

/** Lit une demande dans des paramètres d'adresse. */
export function lireDemande(p: { get(cle: string): string | null }): DemandeCout | null {
  const code = (p.get("code") ?? "").trim().slice(0, 20);
  const nombre = (v: string | null) => Number((v ?? "").replace(/[\s\u202f\u00a0]/g, "").replace(",", "."));
  const valeur = nombre(p.get("valeur"));
  if (!code || !Number.isFinite(valeur) || valeur <= 0 || valeur > 1e13) return null;
  const etats: EtatVehicule[] = ["ELECTRIQUE_NEUF", "NEUF", "1_2_ANS", "3_5_ANS", "PLUS_5_ANS"];
  const poids = nombre(p.get("poids"));
  return {
    code,
    valeur,
    origine: p.get("origine") === "AFRIQUE_HORS_CEDEAO" ? "AFRIQUE_HORS_CEDEAO" : "HORS_AFRIQUE",
    poidsKg: Number.isFinite(poids) && poids > 0 && poids < 1e10 ? poids : undefined,
    etat: etats.find((e) => e === p.get("etat")),
    treizeChevaux: p.get("cv") === "1",
    exonereTva: p.get("exo") === "1",
  };
}
