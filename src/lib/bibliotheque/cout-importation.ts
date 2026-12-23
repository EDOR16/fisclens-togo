/**
 * Coût d'une importation au Togo, au Bénin, au Sénégal, au Burkina Faso, au Mali, au Niger ou en Guinée-Bissau : droits et taxes perçus par la douane.
 *
 * Chaque taux vient d'un texte lu (voir `source`). Ce que les textes ne
 * disent pas n'est pas deviné : les prélèvements dont l'assiette n'est écrite
 * nulle part sont listés à part (`aConfirmer`) et n'entrent pas dans le total.
 * Aucune valeur n'a encore été validée par un professionnel du pays.
 */

import { SIGLES_CI } from "@/lib/bibliotheque/sigles-douane";
import { produitSpecifiqueBenin, regimeTvaBenin } from "@/lib/bibliotheque/accises-benin";
import { exonerationTvaBurkina, taxeBurkina } from "@/lib/bibliotheque/accises-burkina";
import { acciseNiger, emballagePlastique, estTransportNeuf, materielAgricole, prelevementFssp, regimeTvaNiger, tippNiger } from "@/lib/bibliotheque/accises-niger";
import { carburantGuineeBissau, iecCodeSeul, iecGuineeBissau, regimeIvaGuineeBissau, tdusGuineeBissau, valeurReference } from "@/lib/bibliotheque/accises-guinee-bissau";
import { regimeTvaMali, taxeMali } from "@/lib/bibliotheque/accises-mali";
import { alimentPeutEtreExonere, taxeSpecifiqueSenegal, tvaSenegal } from "@/lib/bibliotheque/accises-senegal";
import { acciseTogo } from "@/lib/bibliotheque/accises-togo";
import { exonerationTvaTogo } from "@/lib/bibliotheque/exonerations-tva-togo";
import { ligneTarif, ligneTec } from "@/lib/bibliotheque/douane";

type Bi = { fr: string; en: string };

export type PaysCout = "TG" | "BJ" | "CI" | "GN" | "SN" | "BF" | "ML" | "NE" | "GW";
export const PAYS_COUT: PaysCout[] = ["BJ", "BF", "CI", "GN", "GW", "ML", "NE", "SN", "TG"];
export type Origine = "HORS_AFRIQUE" | "AFRIQUE_HORS_CEDEAO";
/** Véhicules de cinq ans au plus : abattements de l'article 8 de la loi de finances 2026. */
export type EtatVehicule = "ELECTRIQUE_NEUF" | "NEUF" | "1_2_ANS" | "3_5_ANS" | "PLUS_5_ANS" | "USAGE";

export type DemandeCout = {
  /** Togo par défaut. */
  pays?: PaysCout;
  code: string;
  /** Valeur en douane, en FCFA. */
  valeur: number;
  origine: Origine;
  poidsKg?: number;
  etat?: EtatVehicule;
  /** Véhicule de tourisme de 13 chevaux ou plus (accise). */
  treizeChevaux?: boolean;
  /** Produit exonéré de TVA : choix de l'utilisateur. Au Togo, l'annexe TVA du CGI s'applique aussi d'elle-même. */
  exonereTva?: boolean;
  /** Date de l'importation (AAAA-MM-JJ) ; aujourd'hui par défaut. */
  date?: string;
  /** Sénégal : arrivée par voie maritime (prélèvement COSEC). */
  mer?: boolean;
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
  /** Montants hors total, et pourquoi ils n'y sont pas. */
  aConfirmer: LigneCout[];
  texteAConfirmer: Bi;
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
  return { "1_2_ANS": 0.5, "3_5_ANS": 0.35, PLUS_5_ANS: 0, USAGE: 0 }[etat];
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

  const annexe = exonerationTvaTogo(code);
  const sansTva = agricole || vehiculeAide || d.exonereTva === true || annexe?.etendue === "TOTALE";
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
  if (annexe?.etendue === "TOTALE") {
    notes.push({
      fr: "Produit exonéré de TVA : son code figure à l'annexe TVA du code général des impôts, édition 2025 (art. 180-V).",
      en: "VAT-exempt product: its code is listed in the VAT annex to the 2025 tax code (art. 180-V).",
    });
  } else if (annexe && !sansTva) {
    notes.push({
      fr: `L'annexe TVA du code général des impôts n'exonère qu'une partie de ce code : « ${annexe.produit} ». La TVA est comptée ici ; cochez la case si votre produit est exonéré.`,
      en: `The VAT annex to the tax code exempts only part of this code: “${annexe.produit}”. VAT is included here; tick the box if your product is exempt.`,
    });
  }
  return { code, designation: [tarif.libellePosition, tarif.contexte, tarif.designation].map((x) => x.replace(/^[-·/° ]+/, "")).filter(Boolean).join(" · "), valeur: d.valeur, valeurRetenue: base, lignes, totalTaxes, acompte, aPayer: totalTaxes + (acompte?.montant ?? 0), aConfirmer, notes, texteAConfirmer: TEXTE_TOGO };
}

const TEXTE_TOGO: Bi = {
  fr: "Le tableau officiel donne ces montants sans dire exactement comment ils se calculent. Ils s'ajouteraient au total, et à la base de la TVA.",
  en: "The official table gives these charges without saying exactly how they are worked out. They would add to the total, and to the VAT base.",
};
const TEXTE_SENEGAL: Bi = {
  fr: "Ces montants dépendent de la situation de l'importateur ou de l'emballage. Ils ne s'appliquent pas à tous.",
  en: "These charges depend on the importer's situation or on the packaging. They do not apply to everyone.",
};

const FAQ = "Douane sénégalaise, questions fréquentes de juillet 2026";
/** Véhicules pour lesquels la douane sénégalaise montre un droit d'enregistrement. */
const IMMATRICULES = ["8701.21", "8701.22", "8701.23", "8701.24", "8701.29", "8702", "8703", "8704", "8705"];
export const estVehiculeSenegal = (code: string) => commence(code, IMMATRICULES);

/** Calcul montré par la douane sénégalaise : prélèvements sur la valeur ; accise et enregistrement sur valeur + DD + RS ; TVA sur le tout, accise comprise. */
export function coutImportationSenegal(d: DemandeCout): ResultatCout | null {
  const tarif = ligneTec(d.code);
  if (!tarif || tarif.droit === null || !Number.isFinite(d.valeur) || d.valeur <= 0) return null;
  const code = tarif.code;
  const base = d.valeur;
  const notes: Bi[] = [];
  const lignes: LigneCout[] = [];
  const ajouter = (sigle: string, libelle: Bi, taux: number, assiette: number, source: string) => {
    const l = { sigle, libelle, taux, base: assiette, montant: Math.round(assiette * taux), source };
    lignes.push(l);
    return l.montant;
  };
  const dd = ajouter("DD", { fr: "Droit de douane", en: "Customs duty" }, tarif.droit, base, "TEC UEMOA 2022, version 4");
  const rs = ajouter("RS", { fr: "Redevance statistique", en: "Statistical fee" }, 0.01, base, FAQ);
  ajouter("PCS", { fr: "Prélèvement communautaire de solidarité (UEMOA)", en: "WAEMU community solidarity levy" }, 0.008, base, FAQ);
  ajouter("PCC", { fr: "Prélèvement communautaire (CEDEAO)", en: "ECOWAS community levy" }, 0.005, base, FAQ);
  ajouter("PROMAD", { fr: "Modernisation de l'administration des douanes", en: "Customs modernisation levy" }, 0.02, base, FAQ);
  if (d.mer !== false) ajouter("COSEC", { fr: "Conseil sénégalais des chargeurs, voie maritime", en: "Senegalese Shippers' Council, sea freight" }, 0.004, base, FAQ);
  const entree = base + dd + rs;

  const taxe = taxeSpecifiqueSenegal(code);
  const accise = taxe ? ajouter("TSP", { fr: `Taxe spécifique : ${taxe.produit.fr}`, en: `Specific tax: ${taxe.produit.en}` }, taxe.taux, entree, `CGI, art. ${taxe.article}`) : 0;
  if (taxe && !taxe.codesOfficiels) {
    notes.push({
      fr: "La loi nomme les produits soumis à la taxe spécifique, pas leurs codes : le rattachement de ce code est à confirmer.",
      en: "The law names the products liable to the specific tax, not their codes: the match for this code needs confirming.",
    });
  }
  if (taxe?.article === "413" && taxe.taux > 0.5) {
    notes.push({
      fr: "Une taxe additionnelle s'ajoute par litre d'alcool : 800 FCFA de plus de 6° à 15°, 3 000 FCFA au-delà (CGI, art. 413). Elle n'est pas comptée ici.",
      en: "An additional tax applies per litre of alcohol: 800 FCFA above 6% and up to 15%, 3,000 FCFA beyond (tax code, art. 413). It is not included here.",
    });
  }
  if (taxe?.article === "434") {
    notes.push({
      fr: "La douane cite aussi une surtaxe sur les cigarettes, dont le taux actuel n'a pas été trouvé. Elle n'est pas comptée ici.",
      en: "Customs also mentions a surcharge on cigarettes whose current rate was not found. It is not included here.",
    });
  }
  if (code.startsWith("2710")) {
    notes.push({
      fr: "Produit pétrolier : une taxe par hectolitre s'ajoute (CGI, art. 444). Elle n'est pas comptée ici.",
      en: "Petroleum product: a tax per hectolitre is added (tax code, art. 444). It is not included here.",
    });
  }

  const vehicule = estVehiculeSenegal(code);
  if (vehicule) {
    const libelle = `${tarif.contexte} ${tarif.designation}`;
    const selonCode = /Usagés/.test(libelle) ? "USAGE" : /Neufs/.test(libelle) ? "NEUF" : null;
    const choisi = d.etat ? (d.etat === "NEUF" || d.etat === "ELECTRIQUE_NEUF" ? "NEUF" : "USAGE") : null;
    const etat = selonCode ?? choisi;
    if (etat) {
      ajouter("DE", { fr: `Droit d'enregistrement, véhicule ${etat === "NEUF" ? "neuf" : "usagé"}`, en: `Registration duty, ${etat === "NEUF" ? "new" : "used"} vehicle` }, etat === "NEUF" ? 0.01 : 0.03, entree, FAQ);
    }
    if (selonCode && choisi && selonCode !== choisi) {
      notes.push({
        fr: "L'état choisi ne correspond pas au code : c'est l'état indiqué par le tarif qui est retenu.",
        en: "The condition chosen does not match the code: the condition given in the tariff is used.",
      });
    }
    notes.push({
      fr: "Importation interdite au-delà de 8 ans (tourisme, utilitaires de moins de 3,5 t, transport de personnes d'au moins 7 places) ou de 10 ans (marchandises, plus de 3,5 t), sauf dérogation.",
      en: "Imports are banned above 8 years of age (passenger cars, vans under 3.5 t, passenger transport with 7 seats or more) or 10 years (goods vehicles over 3.5 t), unless exempted.",
    });
    notes.push(
      code.startsWith("8703")
        ? {
            fr: "La douane affiche 61,59 % pour une voiture neuve et 64,01 % pour une usagée. Sa ligne de TVA contient une erreur de calcul : 18 % de 133,1 font 23,96 et non 23,58.",
            en: "Customs shows 61.59% for a new car and 64.01% for a used one. Its VAT line contains an arithmetic error: 18% of 133.1 is 23.96, not 23.58.",
          }
        : {
            fr: "Depuis octobre 2025, la loi étend la taxe de 10 % à tous les véhicules importés (loi n° 2025-17, art. 8). La douane ne la compte pas pour cette catégorie dans ses exemples de juillet 2026. Elle n'est pas comptée ici.",
            en: "Since October 2025 the law extends the 10% tax to all imported vehicles (Law No. 2025-17, art. 8). Customs does not count it for this category in its July 2026 examples. It is not included here.",
          }
    );
  }

  if (!d.exonereTva) {
    ajouter("TVA", { fr: "Taxe sur la valeur ajoutée", en: "Value added tax" }, tvaSenegal(code), entree + accise, tvaSenegal(code) === 0.18 ? "CGI, art. 369" : "Note de service n° 02858 de la DGD, 2024");
    notes.push(
      alimentPeutEtreExonere(code)
        ? {
            fr: "Ce produit est peut-être exonéré de TVA. Le sont, s'ils ne sont pas transformés : céréales (sauf riz parfumé), légumes et tubercules, arachide et légumineuses, viandes, œufs, poisson et lait (arrêté n° 3517 de 2013). Cochez alors la case.",
            en: "This product may be VAT-exempt. Unprocessed cereals (except fragrant rice), vegetables and tubers, groundnuts and pulses, meat, eggs, fish and milk are (Order No. 3517 of 2013). If so, tick the box.",
          }
        : {
            fr: "Les médicaments, certains matériels médicaux, les livres et les journaux sont exonérés de TVA (CGI, art. 361). Cochez la case si c'est le cas.",
            en: "Medicines, some medical equipment, books and newspapers are VAT-exempt (tax code, art. 361). Tick the box if that applies.",
          }
    );
  }

  const aConfirmer: LigneCout[] = [
    { sigle: "BIC", libelle: { fr: "Acompte d'impôt, sauf pour les entreprises suivies par la Direction des grandes entreprises", en: "Income tax advance, except for companies handled by the Large Companies Directorate" }, taux: 0.03, base: entree, montant: Math.round(entree * 0.03), source: "CGI, art. 220" },
    { sigle: "PCF", libelle: { fr: "Prélèvement de conformité fiscale, si l'importateur n'a pas d'attestation des impôts", en: "Tax compliance levy, if the importer has no tax office certificate" }, taux: 0.12, base: entree, montant: Math.round(entree * 0.12), source: "CGI, art. 220 bis" },
  ];
  if (code.startsWith("3923")) {
    aConfirmer.push({ sigle: "TEP", libelle: { fr: "Taxe sur les emballages plastiques importés vides", en: "Tax on plastic packaging imported empty" }, taux: 0.025, base, montant: Math.round(base * 0.025), source: "CGI, art. 444 ter" });
  } else {
    notes.push({
      fr: "Un produit importé dans un emballage en plastique paie en plus 0,6 % de sa valeur en douane, ou 0,8 % à partir de 20 litres ou de 25 kg (CGI, art. 444 ter).",
      en: "A product imported in plastic packaging also bears 0.6% of its customs value, or 0.8% from 20 litres or 25 kg (tax code, art. 444 ter).",
    });
  }
  notes.push({
    fr: "Le sucre, des huiles, la farine et le concentré de tomate peuvent supporter une taxe conjoncturelle quand leur prix est sous un seuil. Pommes de terre et oignons : la douane cite une surtaxe de 20 % sur une page non datée.",
    en: "Sugar, some oils, flour and tomato paste may bear a cyclical tax when priced below a threshold. Potatoes and onions: customs mentions a 20% surcharge on an undated page.",
  });
  const totalTaxes = lignes.reduce((s, l) => s + l.montant, 0);
  const designation = [tarif.libellePosition, tarif.contexte, tarif.designation].map((x) => x.replace(/^[-·/° ]+/, "")).filter(Boolean).join(" · ");
  return { code, designation, valeur: base, valeurRetenue: base, lignes, totalTaxes, acompte: null, aPayer: totalTaxes, aConfirmer, texteAConfirmer: TEXTE_SENEGAL, notes };
}

const TEXTE_BURKINA: Bi = {
  fr: "Acompte d'impôt : on paie l'un de ces deux montants, selon le régime fiscal de l'importateur. Les entreprises suivies par la Direction des grandes entreprises en sont exonérées sur attestation.",
  en: "Income tax advance: one of these two amounts is due, depending on the importer's tax regime. Companies handled by the Large Companies Directorate are exempt, with a certificate.",
};
const MINIER = "Code minier de 2015, art. 164, reproduit dans le CGI";

/** Base des taxes du CGI : valeur en douane et tous les droits et taxes de la douane, hors TVA (art. 358, 364, 370, 376, 380 à 382-1) ; TVA sur le tout (art. 310). */
export function coutImportationBurkina(d: DemandeCout): ResultatCout | null {
  const tarif = ligneTec(d.code);
  if (!tarif || tarif.droit === null || !Number.isFinite(d.valeur) || d.valeur <= 0) return null;
  const code = tarif.code;
  const base = d.valeur;
  const notes: Bi[] = [];
  const lignes: LigneCout[] = [];
  const ajouter = (sigle: string, libelle: Bi, taux: number, assiette: number, source: string) => {
    const l = { sigle, libelle, taux, base: assiette, montant: Math.round(assiette * taux), source };
    lignes.push(l);
    return l.montant;
  };
  let porte = base;
  porte += ajouter("DD", { fr: "Droit de douane", en: "Customs duty" }, tarif.droit, base, "TEC UEMOA 2022, version 4");
  porte += ajouter("RS", { fr: "Redevance statistique", en: "Statistical fee" }, 0.01, base, MINIER);
  porte += ajouter("PCS", { fr: "Prélèvement communautaire de solidarité (UEMOA)", en: "WAEMU community solidarity levy" }, 0.008, base, "Taux réduit par un acte de l'UEMOA du 10/04/2017 ; à confirmer au Burkina Faso");
  porte += ajouter("PC", { fr: "Prélèvement confédéral (AES)", en: "AES confederal levy" }, 0.005, base, "Décision de l'AES du 28/03/2025, selon la presse");

  let taxes = 0;
  const taxe = taxeBurkina(code);
  if (taxe) {
    taxes += ajouter("TS", { fr: `Taxe sur le produit : ${taxe.produit.fr}`, en: `Tax on the product: ${taxe.produit.en}` }, taxe.taux, porte, `CGI, art. ${taxe.article}`);
    if (taxe.note) notes.push(taxe.note);
    notes.push({
      fr: "La loi nomme les produits taxés, pas leurs codes : le rattachement de ce code est à confirmer.",
      en: "The law names the taxed products, not their codes: the match for this code needs confirming.",
    });
  }
  const tourisme = code.startsWith("8703");
  if (tourisme && d.treizeChevaux) {
    taxes += ajouter("TVT", { fr: "Taxe sur les véhicules de tourisme de 13 chevaux ou plus", en: "Tax on passenger cars of 13 fiscal horsepower or more" }, 0.05, porte, "CGI, art. 382");
  }
  if (tourisme && !d.treizeChevaux) {
    notes.push({ fr: "À partir de 13 chevaux, une taxe de 5 % s'ajoute (CGI, art. 382) : cochez la case.", en: "From 13 fiscal horsepower, a 5% tax is added (tax code, art. 382): tick the box." });
  }
  if (code.startsWith("2402")) {
    taxes += ajouter("CSCB", { fr: "Contribution spéciale sur la consommation, cigarettes", en: "Special consumption contribution, cigarettes" }, 0.05, porte, "Loi n° 009-2023, art. 6");
  }

  // Taxes au poids, au litre ou à l'unité : la quantité n'est pas demandée, elles ne sont pas comptées.
  const quantite: Bi | null =
    commence(code, ["2203"])
      ? { fr: "160 FCFA par litre de bière (contribution spéciale sur la consommation)", en: "160 FCFA per litre of beer (special consumption contribution)" }
      : commence(code, ["2204", "2205", "2206"])
        ? { fr: "250 FCFA par litre (contribution spéciale sur la consommation)", en: "250 FCFA per litre (special consumption contribution)" }
        : commence(code, ["2207", "2208"])
          ? { fr: "200 ou 350 FCFA par litre (contribution spéciale sur la consommation)", en: "200 or 350 FCFA per litre (special consumption contribution)" }
          : commence(code, ["2202", "2009"])
            ? { fr: "80 FCFA par litre (contribution spéciale sur la consommation)", en: "80 FCFA per litre (special consumption contribution)" }
            : commence(code, ["3303", "3304", "3305", "3307"])
              ? { fr: "50 FCFA par kg (contribution spéciale sur la consommation)", en: "50 FCFA per kg (special consumption contribution)" }
              : commence(code, ["3923.21", "3923.29"])
                ? { fr: "20 FCFA par kg de sachets (contribution spéciale sur la consommation)", en: "20 FCFA per kg of bags (special consumption contribution)" }
                : commence(code, ["8711"])
                  ? { fr: "5 000 FCFA par deux-roues, 10 000 FCFA par trois-roues (contribution spéciale sur la consommation)", en: "5,000 FCFA per two-wheeler, 10,000 FCFA per three-wheeler (special consumption contribution)" }
                  : commence(code, ["8701", "8702", "8703", "8704", "8705"])
                    ? { fr: "par véhicule de quatre roues ou plus, 20 000 FCFA (contribution spéciale sur la consommation) et 15 000 FCFA (contribution pour la recherche, créée en 2026)", en: "per vehicle with four wheels or more, 20,000 FCFA (special consumption contribution) and 15,000 FCFA (research contribution, created in 2026)" }
                    : commence(code, ["2523"])
                      ? { fr: "2 000 FCFA par tonne de ciment (CGI, art. 392-14)", en: "2,000 FCFA per tonne of cement (tax code, art. 392-14)" }
                      : commence(code, ["2710"])
                        ? { fr: "125 FCFA par litre de super et 50 FCFA par litre de gasoil (CGI, art. 379)", en: "125 FCFA per litre of premium petrol and 50 FCFA per litre of diesel (tax code, art. 379)" }
                        : null;
  if (quantite) {
    notes.push({ fr: `À ajouter, selon la quantité : ${quantite.fr}. Ces montants ne sont pas comptés ici.`, en: `To be added, depending on quantity: ${quantite.en}. These amounts are not included here.` });
  }

  const exo = exonerationTvaBurkina(code);
  let tva = 0;
  if (exo === "oui") {
    notes.push({ fr: "Ce code figure dans la liste des produits exonérés de TVA (CGI, art. 308).", en: "This code is on the list of VAT-exempt products (tax code, art. 308)." });
  } else if (!d.exonereTva) {
    tva = ajouter("TVA", { fr: "Taxe sur la valeur ajoutée", en: "Value added tax" }, 0.18, porte + taxes, "CGI, art. 310 et 317");
    if (exo === "partiel") {
      notes.push({ fr: "Une partie des produits de ce code est exonérée de TVA (CGI, art. 308). Cochez la case si c'est le cas.", en: "Some products under this code are VAT-exempt (tax code, art. 308). Tick the box if that applies." });
    } else if (exo === "solaire") {
      notes.push({ fr: "Le matériel solaire de ce code est exonéré de TVA avec une attestation de l'ANEREE (CGI, art. 308). Cochez alors la case.", en: "Solar equipment under this code is VAT-exempt with a certificate from ANEREE (tax code, art. 308). If so, tick the box." });
    }
  }
  notes.push(
    {
      fr: "Prélèvement confédéral : il a remplacé en 2025 celui de la CEDEAO, au même taux. Un guide privé indique que l'ancien apparaît encore dans un bulletin de la douane de 2026 ; s'il est perçu en plus, ajoutez 0,5 %.",
      en: "Confederal levy: in 2025 it replaced the ECOWAS levy, at the same rate. A private guide says the old one still appears in a 2026 customs bulletin; if it is charged as well, add 0.5%.",
    },
    {
      fr: "PCS : un texte burkinabè de 2015 indique 1 %. Un acte de l'UEMOA du 10 avril 2017 a réduit ce taux : le Mali, le Sénégal, le Togo et la Côte d'Ivoire appliquent 0,8 %, retenu ici.",
      en: "PCS: a 2015 Burkinabè text gives 1%. A WAEMU act of 10 April 2017 lowered it: Mali, Senegal, Togo and Côte d'Ivoire apply 0.8%, used here.",
    },
    {
      fr: "Selon l'OMC (2017), s'ajoutaient 1 % de la valeur FOB pour la vérification des importations et 0,25 % de la valeur déclarée pour le transport par route. Ces taux sont anciens et ne sont pas comptés.",
      en: "According to the WTO (2017), 1% of the FOB value was added for import verification and 0.25% of the declared value for road transport. These rates are old and not included.",
    }
  );

  const totalTaxes = lignes.reduce((s, l) => s + l.montant, 0);
  const baseAib = porte + taxes + tva;
  const acompte = (taux: number, sigle: string, libelle: Bi): LigneCout => ({ sigle, libelle, taux, base: baseAib, montant: Math.round(baseAib * taux), source: "CGI, art. 200 et 202" });
  const aConfirmer = [
    acompte(0.01, "AIB 1 %", { fr: "Importateur au régime réel", en: "Importer under the standard (réel) regime" }),
    acompte(0.05, "AIB 5 %", { fr: "Autres importateurs", en: "Other importers" }),
  ];
  const designation = [tarif.libellePosition, tarif.contexte, tarif.designation].map((x) => x.replace(/^[-·/° ]+/, "")).filter(Boolean).join(" · ");
  return { code, designation, valeur: base, valeurRetenue: base, lignes, totalTaxes, acompte: null, aPayer: totalTaxes, aConfirmer, texteAConfirmer: TEXTE_BURKINA, notes };
}

const TEXTE_MALI: Bi = {
  fr: "Précompte sur l'impôt sur les bénéfices : il n'est dû que par l'importateur sans numéro d'identification fiscale, ou qui ne remplit pas les conditions du commerce extérieur.",
  en: "Advance on income tax: due only from importers with no tax identification number, or who do not meet the foreign trade requirements.",
};
const CIRCULAIRE = "Lettre circulaire de la douane n° 0021 du 05/12/2022";

/** Base de l'ISCP et du précompte : valeur en douane et droits et taxes d'entrée, hors TVA (CGI, art. 243 et 98-E) ; TVA sur le tout (art. 198 et 199). */
export function coutImportationMali(d: DemandeCout): ResultatCout | null {
  const tarif = ligneTec(d.code);
  if (!tarif || tarif.droit === null || !Number.isFinite(d.valeur) || d.valeur <= 0) return null;
  const code = tarif.code;
  const base = d.valeur;
  const notes: Bi[] = [];
  const lignes: LigneCout[] = [];
  const ajouter = (sigle: string, libelle: Bi, taux: number, assiette: number, source: string) => {
    const l = { sigle, libelle, taux, base: assiette, montant: Math.round(assiette * taux), source };
    lignes.push(l);
    return l.montant;
  };
  const regime = regimeTvaMali(code);
  const solaireExonere = regime === "solaire" && d.exonereTva === true;

  let porte = base;
  if (!solaireExonere) porte += ajouter("DD", { fr: "Droit de douane", en: "Customs duty" }, tarif.droit, base, "TEC UEMOA 2022, version 4");
  porte += ajouter("RS", { fr: "Redevance statistique", en: "Statistical fee" }, 0.01, base, CIRCULAIRE);
  porte += ajouter("PCS", { fr: "Prélèvement communautaire de solidarité (UEMOA)", en: "WAEMU community solidarity levy" }, 0.008, base, CIRCULAIRE);
  porte += ajouter("PC-AES", { fr: "Prélèvement confédéral (AES)", en: "AES confederal levy" }, 0.005, base, "JO du Mali n° 11 de 2026 pour le prélèvement ; taux selon la presse");

  let iscp = 0;
  const taxe = taxeMali(code);
  if (taxe) {
    iscp = ajouter("ISCP", { fr: `Impôt spécial sur certains produits : ${taxe.produit.fr}`, en: `Special tax on certain products: ${taxe.produit.en}` }, taxe.taux, porte, "Décret n° 2025-0732, annexe ; CGI, art. 243");
    if (taxe.note) notes.push(taxe.note);
  }
  if (commence(code, ["2203", "2204", "2205", "2206", "2207", "2208"])) {
    notes.push({
      fr: "À ajouter selon la quantité : 2 000 FCFA par litre (plus de 6° et jusqu'à 15°) ou 6 000 FCFA par litre (plus de 15°). L'ordonnance n° 2025-007 (art. 17) cite les positions 2203, 2204, 2205 et 2208 pour le premier tarif, 2207 pour le second. Ce montant n'est pas compté ici.",
      en: "To be added, depending on quantity: 2,000 FCFA per litre (above 6% and up to 15% alcohol) or 6,000 FCFA per litre (above 15%). Ordinance No. 2025-007 (art. 17) cites headings 2203, 2204, 2205 and 2208 for the first rate, 2207 for the second. This amount is not included here.",
    });
  }
  if (regime === "petrole" || code.startsWith("2711.13")) {
    notes.push({
      fr: "Produit pétrolier : la taxe intérieure sur les produits pétroliers s'ajoute (CGI, art. 250 à 253). Un arrêté fixe ses montants, que nous n'avons pas trouvés : le total est donc incomplet.",
      en: "Petroleum product: the domestic tax on petroleum products is added (tax code, art. 250 to 253). Its amounts are set by a ministerial order we have not found, so the total is incomplete.",
    });
  }
  if (code.startsWith("8703")) {
    notes.push({
      fr: "Véhicule d'occasion de plus de 12 mois : la valeur en douane est de 85 % de la cote Argus, plus 10 % pour le transport et l'assurance ; si le modèle n'est plus coté, on prend 80 % de la dernière cote (arrêté n° 2024-4417). Saisissez la valeur ainsi calculée.",
      en: "Used vehicle over 12 months old: the customs value is 85% of the Argus price guide value, plus 10% for transport and insurance; if the model is no longer listed, 80% of its last value is used (Order No. 2024-4417). Enter the value worked out this way.",
    });
  }

  if (regime === "oui") {
    notes.push({
      fr: "Ce produit figure dans la liste des exonérations de TVA (CGI, art. 195). Cette liste suit une ancienne nomenclature : le code 2022 est à confirmer.",
      en: "This product is on the list of VAT exemptions (tax code, art. 195). That list follows an older nomenclature: the 2022 code needs confirming.",
    });
  } else if (regime === "nom" || regime === "petrole") {
    notes.push({
      fr: "Le CGI (art. 195) exonère de TVA les ventes de céréales en grains, de viandes et abats crus et de produits pétroliers. Cette exonération est appliquée ici à l'importation : à confirmer.",
      en: "The tax code (art. 195) exempts sales of cereal grains, raw meat and offal, and petroleum products from VAT. The exemption is applied here to imports: to be confirmed.",
    });
  } else if (!d.exonereTva) {
    const taux = regime === "reduit" ? 0.05 : 0.18;
    ajouter("TVA", { fr: "Taxe sur la valeur ajoutée", en: "Value added tax" }, taux, porte + iscp, regime === "reduit" ? "CGI, art. 229 et annexe D" : "CGI, art. 198, 199 et 229");
    if (regime === "partiel") {
      notes.push({
        fr: "Une partie des produits de ce code est exonérée de TVA (CGI, art. 195). Cochez la case si c'est le cas. Pour le riz décortiqué ou blanchi, la loi dit seulement « céréales en grains » : à demander à la douane.",
        en: "Some products under this code are VAT-exempt (tax code, art. 195). Tick the box if that applies. For husked or milled rice, the law only says “cereal grains”: ask customs.",
      });
    } else if (regime === "solaire5") {
      notes.push({
        fr: "Pour un équipement d'énergie solaire, éolienne ou de bioénergie, la TVA de ce code est de 5 % au lieu de 18 % (CGI, annexe D).",
        en: "For solar, wind or bioenergy equipment, VAT on this code is 5% instead of 18% (tax code, annex D).",
      });
    }
  }
  if (regime === "solaire") {
    notes.push({
      fr: "Un équipement d'énergie renouvelable de ce code est exonéré de droit de douane et de TVA ; la redevance statistique et les prélèvements communautaires restent dus (ordonnance n° 2020-012). Cochez la case « Produit exonéré de TVA » pour l'appliquer aux deux.",
      en: "Renewable energy equipment under this code is exempt from customs duty and VAT; the statistical fee and community levies remain due (Ordinance No. 2020-012). Tick the “VAT-exempt product” box to apply it to both.",
    });
  }
  notes.push(
    {
      fr: "Prélèvement confédéral : un arrêté de février 2026 le cite à la place de celui de la CEDEAO. Le taux de 0,5 % vient de la presse, qui cite le ministre malien.",
      en: "Confederal levy: an order of February 2026 cites it in place of the ECOWAS levy. The 0.5% rate comes from the press, quoting the Malian minister.",
    },
    {
      fr: "Certains produits supportent aussi une taxe d'ajustement (TAI) ou une taxe conjoncturelle (TCI) à l'importation. Le budget 2026 en attend encore des recettes, mais nous n'avons trouvé ni les produits ni les taux.",
      en: "Some products also bear an import adjustment tax (TAI) or a cyclical import tax (TCI). The 2026 budget still expects revenue from them, but we found neither the products nor the rates.",
    },
    {
      fr: "Selon l'OMC (2017), s'ajoutait 0,75 % de la valeur FOB pour la vérification des importations. Ce taux est ancien et n'est pas compté.",
      en: "According to the WTO (2017), 0.75% of the FOB value was added for import verification. This rate is old and not included.",
    }
  );

  const totalTaxes = lignes.reduce((s, l) => s + l.montant, 0);
  const basePrecompte = porte + iscp;
  const aConfirmer: LigneCout[] = [
    {
      sigle: "Précompte",
      libelle: { fr: "Importateur sans numéro fiscal ou hors conditions du commerce extérieur", en: "Importer with no tax number or not meeting foreign trade requirements" },
      taux: 0.05,
      base: basePrecompte,
      montant: Math.round(basePrecompte * 0.05),
      source: "CGI, art. 98-A à 98-F",
    },
  ];
  const designation = [tarif.libellePosition, tarif.contexte, tarif.designation].map((x) => x.replace(/^[-·/° ]+/, "")).filter(Boolean).join(" · ");
  return { code, designation, valeur: base, valeurRetenue: base, lignes, totalTaxes, acompte: null, aPayer: totalTaxes, aConfirmer, texteAConfirmer: TEXTE_MALI, notes };
}

const TEXTE_NIGER: Bi = {
  fr: "Ces montants dépendent de l'importateur ou du produit, ou bien leur texte officiel n'a pas été trouvé. Ils ne s'appliquent pas à tous.",
  en: "These charges depend on the importer or the product, or their official text was not found. They do not apply to everyone.",
};
const BUDGET_NE = "Ministère des Finances, budget citoyen 2025, p. 16";

/** Accise sur valeur + droits d'entrée (CGI, art. 372) ; TVA sur le tout sauf TIPP (art. 328 et 329) ; précompte sur le tout, TVA comprise (art. 92). */
export function coutImportationNiger(d: DemandeCout): ResultatCout | null {
  const tarif = ligneTec(d.code);
  if (!tarif || tarif.droit === null || !Number.isFinite(d.valeur) || d.valeur <= 0) return null;
  const code = tarif.code;
  const base = d.valeur;
  const notes: Bi[] = [];
  const lignes: LigneCout[] = [];
  const ajouter = (sigle: string, libelle: Bi, taux: number, assiette: number, source: string) => {
    const l = { sigle, libelle, taux, base: assiette, montant: Math.round(assiette * taux), source };
    lignes.push(l);
    return l.montant;
  };
  const neuf = estTransportNeuf(code);

  let total = base;
  if (!neuf) total += ajouter("DD", { fr: "Droit de douane", en: "Customs duty" }, tarif.droit, base, "TEC UEMOA 2022, version 4");
  total += ajouter("RS", { fr: "Redevance statistique", en: "Statistical fee" }, 0.01, base, BUDGET_NE);
  total += ajouter("PCS", { fr: "Prélèvement communautaire de solidarité (UEMOA)", en: "WAEMU community solidarity levy" }, 0.008, base, "Taux réduit par un acte de l'UEMOA du 10/04/2017 ; à confirmer au Niger");
  total += ajouter("PC-AES", { fr: "Prélèvement confédéral (AES)", en: "AES confederal levy" }, 0.005, base, "Ordonnance n° 2026-45, art. 20, pour le prélèvement ; taux selon la presse");
  if (neuf) {
    notes.push({
      fr: "Véhicule neuf de transport de marchandises ou de voyageurs : exonéré de droits et taxes, sauf la redevance statistique et les prélèvements communautaires (loi de finances 2023, art. 48, rappelé par le budget 2025). À confirmer pour votre véhicule.",
      en: "New goods or passenger transport vehicle: exempt from duties and taxes, except the statistical fee and community levies (2023 finance law, art. 48, restated in the 2025 budget). Confirm for your vehicle.",
    });
  }

  const accise = acciseNiger(code);
  if (accise) {
    total += ajouter("ACC", { fr: `Droit d'accise : ${accise.produit.fr}`, en: `Excise duty: ${accise.produit.en}` }, accise.taux, total, "CGI 2026, art. 369 et 372");
    if (accise.note) notes.push(accise.note);
  }
  const tipp = tippNiger(code);
  if (tipp) {
    const u = tipp.unite === "l" ? { fr: "litre", en: "litre" } : { fr: "kilogramme net", en: "net kilogram" };
    notes.push({
      fr: `Produit pétrolier : ajoutez ${tipp.montant} FCFA par ${u.fr} (CGI, art. 384). Ce montant n'est pas compté ici et n'entre pas dans la base de la TVA. Un texte réglementaire peut l'ajuster.`,
      en: `Petroleum product: add ${tipp.montant} FCFA per ${u.en} (tax code, art. 384). This amount is not included here and is not part of the VAT base. It may be adjusted by regulation.`,
    });
  }

  const regime = regimeTvaNiger(code);
  const horsTva = total;
  const aConfirmer: LigneCout[] = [];
  if (!neuf && !d.exonereTva && regime !== "riz" && regime !== "exonere") {
    total += ajouter("TVA", { fr: "Taxe sur la valeur ajoutée", en: "Value added tax" }, regime === "reduit" ? 0.05 : 0.19, horsTva, "CGI 2026, art. 328, 329 et 336");
    if (regime === "reduit") {
      notes.push({
        fr: "TVA réduite à 5 % pour le sucre, l'huile alimentaire, les aliments du bétail, le lait manufacturé et les farines de céréales (CGI, art. 336). La loi ne donne pas leurs codes : rattachement à confirmer.",
        en: "VAT is reduced to 5% for sugar, edible oil, livestock feed, manufactured milk and cereal flours (tax code, art. 336). The law gives no codes: the match needs confirming.",
      });
    } else if (regime === "reduit-partiel") {
      notes.push({
        fr: "Ce produit relève peut-être de la TVA à 5 %, comme lait manufacturé ou aliment du bétail (CGI, art. 336) : à demander à la douane. Le taux de 19 % est compté ici.",
        en: "This product may qualify for 5% VAT, as manufactured milk or livestock feed (tax code, art. 336): ask customs. 19% is used here.",
      });
    } else if (regime === "partiel") {
      notes.push({
        fr: "Une partie des produits de ce code est exonérée de TVA (CGI, art. 322) : cochez la case si c'est le cas.",
        en: "Some products under this code are VAT-exempt (tax code, art. 322): tick the box if that applies.",
      });
    }
  } else if (regime === "riz") {
    notes.push({
      fr: "Le riz est exonéré de TVA, sauf le « riz de luxe » (CGI, art. 322). La loi ne dit pas ce qu'est un riz de luxe : demandez à la douane.",
      en: "Rice is VAT-exempt, except “luxury rice” (tax code, art. 322). The law does not say what luxury rice is: ask customs.",
    });
    if (!d.exonereTva) aConfirmer.push({ sigle: "TVA", libelle: { fr: "Si c'est un « riz de luxe »", en: "If it counts as “luxury rice”" }, taux: 0.19, base: horsTva, montant: Math.round(horsTva * 0.19), source: "CGI 2026, art. 322 et 336" });
  } else if (regime === "exonere" && !neuf) {
    notes.push({
      fr: "Ce produit figure dans la liste des exonérations de TVA (CGI, art. 322, dans sa rédaction du 21 août 2026).",
      en: "This product is on the list of VAT exemptions (tax code, art. 322, as amended on 21 August 2026).",
    });
  }

  const libelle = `${tarif.contexte} ${tarif.designation}`;
  const fssp = prelevementFssp(code, libelle);
  if (fssp) aConfirmer.push({ sigle: "FSSP", libelle: { fr: `Prélèvement pour le Fonds de solidarité : ${fssp.produit.fr}`, en: `Solidarity fund levy: ${fssp.produit.en}` }, taux: fssp.taux, base, montant: Math.round(base * fssp.taux), source: "Ordonnance n° 2025-35, texte non trouvé ; taux publiés par GTAI (agence publique allemande)" });
  aConfirmer.push({ sigle: "PUA", libelle: { fr: "Prélèvement de l'Union africaine, marchandises non africaines", en: "African Union levy, non-African goods" }, taux: 0.002, base, montant: Math.round(base * 0.002), source: "Recette citée par l'ordonnance n° 2026-45, art. 20 ; taux de la décision de l'UA de 2016" });
  if (emballagePlastique(code)) aConfirmer.push({ sigle: "TPE", libelle: { fr: "Taxe de protection de l'environnement, emballages plastiques", en: "Environmental protection tax, plastic packaging" }, taux: 0.4, base, montant: Math.round(base * 0.4), source: "CGI 2026, art. 430 à 432 ; calculée ici sur la valeur en douane" });
  const sansNif = Math.round(total * 0.05);
  aConfirmer.push(
    { sigle: "Précompte 5 %", libelle: { fr: "Importateur sans numéro d'identification fiscale : remplace l'acompte de 3 %", en: "Importer with no tax identification number: replaces the 3% advance" }, taux: 0.05, base: total, montant: sansNif, source: "CGI 2026, art. 92 et 93" },
    { sigle: "Retenue de conformité", libelle: { fr: "Importateur inconnu du fichier des impôts, sans attestation de régularité fiscale", en: "Importer not on the tax register, with no tax compliance certificate" }, taux: 0.1, base: total, montant: Math.round(total * 0.1), source: "CGI 2026, art. 108 à 110 ; base hors précompte, à confirmer" }
  );

  if (materielAgricole(code)) {
    notes.push({
      fr: "Le matériel agricole et d'irrigation est exonéré de droits et taxes, sauf les prélèvements communautaires, selon une liste réglementaire que nous n'avons pas trouvée (loi de finances 2023, art. 47). L'avantage n'est pas appliqué ici.",
      en: "Farming and irrigation equipment is exempt from duties and taxes, except community levies, under a regulatory list we have not found (2023 finance law, art. 47). The benefit is not applied here.",
    });
  }
  if (!fssp) {
    notes.push({
      fr: "Un prélèvement de 3 à 12 % frappe les biens dits de luxe depuis fin 2025 (ordonnance n° 2025-35). Ce produit ne figure pas dans les catégories que nous connaissons, mais le texte officiel n'a pas été trouvé.",
      en: "A 3 to 12% levy has applied to so-called luxury goods since late 2025 (Ordinance No. 2025-35). This product is not in the categories we know of, but the official text was not found.",
    });
  }
  notes.push(
    {
      fr: "L'acompte d'impôt n'est pas dû sur ce qu'un particulier importe pour son usage personnel. Une entreprise le déduit de son impôt (CGI, art. 90 et 95).",
      en: "The income tax advance is not due on goods individuals import for personal use. Companies deduct it from their tax (tax code, art. 90 and 95).",
    },
    {
      fr: "Pour certains produits aussi fabriqués au Niger, il faut une autorisation d'importation et l'achat d'un quota local (ordonnance n° 2025-36). Leur liste est fixée par un arrêté non trouvé.",
      en: "For some goods also made in Niger, importers need an import permit and must buy a quota locally (Ordinance No. 2025-36). The list is set by an order we have not found.",
    },
    {
      fr: "Selon l'OMC (2017), s'ajoutait 1 % de la valeur FOB pour la vérification des importations. Ce taux est ancien et n'est pas compté.",
      en: "According to the WTO (2017), 1% of the FOB value was added for import verification. This rate is old and not included.",
    }
  );

  const totalTaxes = lignes.reduce((s, l) => s + l.montant, 0);
  const acompte: LigneCout = {
    sigle: "Précompte",
    libelle: { fr: "Acompte sur l'impôt sur les bénéfices, importateur avec numéro d'identification fiscale", en: "Advance on income tax, importer with a tax identification number" },
    taux: 0.03,
    base: total,
    montant: Math.round(total * 0.03),
    source: "CGI 2026, art. 92 et 93",
  };
  const designation = [tarif.libellePosition, tarif.contexte, tarif.designation].map((x) => x.replace(/^[-·/° ]+/, "")).filter(Boolean).join(" · ");
  return { code, designation, valeur: base, valeurRetenue: base, lignes, totalTaxes, acompte, aPayer: totalTaxes + acompte.montant, aConfirmer, texteAConfirmer: TEXTE_NIGER, notes };
}

const TEXTE_GUINEE_BISSAU: Bi = {
  fr: "Ces montants dépendent de l'importateur, ou bien deux textes se contredisent. Ils ne s'appliquent pas à tous.",
  en: "These charges depend on the importer, or two texts contradict each other. They do not apply to everyone.",
};
const TABLE_GW = "Tableau résumé des droits et taxes, douane de Guinée-Bissau";
const ORDRE_GW = (n: string) => `Ordre de service GDGA ${n}`;

/** Base de l'IEC : valeur + DD + RS + PC + PCS ; base de l'IVA : la même, plus l'IEC (tableau de la douane) et la TDUS (code de l'IVA, art. 17). */
export function coutImportationGuineeBissau(d: DemandeCout): ResultatCout | null {
  const tarif = ligneTec(d.code);
  if (!tarif || tarif.droit === null || !Number.isFinite(d.valeur) || d.valeur <= 0) return null;
  const code = tarif.code;
  const base = d.valeur;
  const notes: Bi[] = [];
  const lignes: LigneCout[] = [];
  const aConfirmer: LigneCout[] = [];
  const ajouter = (sigle: string, libelle: Bi, taux: number, assiette: number, source: string) => {
    const l = { sigle, libelle, taux, base: assiette, montant: Math.round(assiette * taux), source };
    lignes.push(l);
    return l.montant;
  };
  const carburant = carburantGuineeBissau(code);

  let total = base;
  total += ajouter("DD", { fr: "Droit de douane", en: "Customs duty" }, tarif.droit, base, carburant ? ORDRE_GW("12/25") : "TEC UEMOA 2022, version 4");
  if (!carburant) {
    total += ajouter("RS", { fr: "Redevance statistique", en: "Statistical fee" }, 0.01, base, TABLE_GW);
    total += ajouter("PCS", { fr: "Prélèvement communautaire de solidarité (UEMOA)", en: "WAEMU community solidarity levy" }, 0.01, base, TABLE_GW);
    notes.push({
      fr: "PCS : la douane bissau-guinéenne publie 1 %, alors que le tarif de l'UEMOA indique 0,8 %. Le taux national est retenu, à confirmer.",
      en: "PCS: Bissau-Guinean customs publishes 1%, whereas the WAEMU tariff gives 0.8%. The national rate is used, to be confirmed.",
    });
  }
  total += ajouter("PC", { fr: "Prélèvement communautaire (CEDEAO)", en: "ECOWAS community levy" }, 0.005, base, carburant ? ORDRE_GW("12/25") : TABLE_GW);

  const iec = iecGuineeBissau(code);
  const seul = iecCodeSeul(code);
  if (carburant) {
    if (carburant.iec > 0) total += ajouter("IEC", { fr: "Accise sur les carburants", en: "Excise on fuel" }, carburant.iec, total, ORDRE_GW("12/25"));
    if (carburant.fonds > 0) aConfirmer.push({ sigle: "FR", libelle: { fr: "Fonds routier, calculé ici sur la valeur en douane", en: "Road fund, worked out here on the customs value" }, taux: carburant.fonds, base, montant: Math.round(base * carburant.fonds), source: `${ORDRE_GW("12/25")}, qui ne dit pas la base` });
    notes.push({
      fr: `Carburant : la douane ne taxe pas le prix réel, mais une base fixée à ${carburant.base.toLocaleString("fr-FR")} FCFA par litre depuis septembre 2025. Saisissez comme valeur le nombre de litres multiplié par ce montant. L'arrêté fixe aussi la RS et le PCS à zéro.`,
      en: `Fuel: customs does not tax the actual price but a base set at ${carburant.base} FCFA per litre since September 2025. Enter the number of litres multiplied by this amount as the value. The order also sets RS and PCS at zero.`,
    });
    if (code.startsWith("2710.19.21")) {
      notes.push({
        fr: "Le gasoil des centrales électriques de l'intérieur a un régime à part : base de 20,02 FCFA par litre, sans accise ni fonds routier.",
        en: "Diesel for inland power plants has its own regime: a base of 20.02 FCFA per litre, with no excise or road fund.",
      });
    }
  } else if (iec) {
    const assiette = total;
    total += ajouter("IEC", { fr: `Accise : ${iec.produit.fr}`, en: `Excise duty: ${iec.produit.en}` }, iec.taux, assiette, `${ORDRE_GW("7/22")} ; loi n° 1/2022, art. 22`);
    if (iec.note) notes.push(iec.note);
    if (iec.code2022) {
      const c = iec.code2022;
      const p = Math.round(c.taux * 100);
      if (c.taux !== iec.taux) aConfirmer.push({ sigle: "IEC, loi 6/2022", libelle: { fr: "Accise au taux du code de l'IEC, à la place de la ligne IEC ci-dessus", en: "Excise at the excise code rate, instead of the IEC line above" }, taux: c.taux, base: assiette, montant: Math.round(assiette * c.taux), source: "Loi n° 6/2022, tableau annexe" });
      notes.push({
        fr: `La loi n° 6/2022, publiée en mars 2022, fixe l'accise à ${p} %${c.minimum ? `, avec un minimum de ${c.minimum.fr}` : ""}. L'ordre de service de la douane, daté d'avril 2022, garde les taux de la loi n° 1/2022 : ce sont eux qui sont comptés. À confirmer avec la douane.`,
        en: `Law No. 6/2022, published in March 2022, sets excise at ${p}%${c.minimum ? `, with a minimum of ${c.minimum.en}` : ""}. The customs service order of April 2022 keeps the rates of Law No. 1/2022, which are used here. Confirm with customs.`,
      });
    }
  } else if (seul) {
    aConfirmer.push({ sigle: "IEC", libelle: { fr: `Accise : ${seul.produit.fr}`, en: `Excise duty: ${seul.produit.en}` }, taux: seul.taux, base: total, montant: Math.round(total * seul.taux), source: "Loi n° 6/2022, tableau annexe ; absent de l'ordre de service GDGA 7/22" });
  } else if (code.startsWith("2710")) {
    notes.push({
      fr: "La loi n° 1/2022 prévoit une accise de 100 FCFA par litre sur les produits pétroliers. La douane ne l'applique pas à l'essence et au gasoil ; pour ce produit, demandez-lui. Elle n'est pas comptée ici.",
      en: "Law No. 1/2022 sets an excise of 100 FCFA per litre on petroleum products. Customs does not apply it to petrol and diesel; for this product, ask customs. It is not included here.",
    });
  }

  const tdus = tdusGuineeBissau(code);
  if (tdus === "oui") {
    total += ajouter("TDUS", { fr: "Taxe de développement urbain durable, matériaux de construction", en: "Sustainable urban development tax, building materials" }, 0.02, base, `Loi n° 1/2022, art. 21 ; codes : ${ORDRE_GW("11/21")}`);
    if (code.startsWith("2523")) {
      notes.push({
        fr: "Ciment : en 2021, la taxe de développement urbain comptait aussi 5 FCFA par kg. La loi n° 1/2022 ne garde que les 2 %.",
        en: "Cement: in 2021 the urban development tax also included 5 FCFA per kg. Law No. 1/2022 keeps only the 2%.",
      });
    }
  } else if (tdus === "peut-etre") {
    notes.push({
      fr: "Certains câbles de ce code paient peut-être la taxe de développement urbain durable (2 %) : la douane cite d'anciens codes (8544.41 et 8544.59). Elle n'est pas comptée.",
      en: "Some cables under this code may bear the sustainable urban development tax (2%): customs quotes old codes (8544.41 and 8544.59). It is not included.",
    });
  }

  const regime = regimeIvaGuineeBissau(code);
  if (!d.exonereTva && regime !== "exonere") {
    total += ajouter("IVA", { fr: "Taxe sur la valeur ajoutée", en: "Value added tax" }, regime === "reduit" ? 0.1 : 0.19, total, carburant ? ORDRE_GW("12/25") : "Loi n° 4/2022, code de l'IVA, art. 17 et 18");
    if (regime === "reduit") {
      notes.push({
        fr: "TVA réduite à 10 % : la loi nomme le produit sans donner son code (code de l'IVA, annexe I). Le rattachement suit la liste de la douane de 2018 quand elle existe ; à confirmer.",
        en: "VAT reduced to 10%: the law names the product without giving its code (VAT code, Annex I). The match follows the 2018 customs list where there is one; to be confirmed.",
      });
    } else if (regime === "reduit-peut-etre") {
      notes.push({
        fr: "Ce produit relève peut-être de la TVA à 10 % (farine, pain, matériel agricole, solaire ou informatique, publications) : demandez à la douane. Le taux de 19 % est compté ici.",
        en: "This product may qualify for 10% VAT (flour, bread, farm, solar or computer equipment, publications): ask customs. 19% is used here.",
      });
    } else if (regime === "exonere-peut-etre") {
      notes.push({
        fr: "Ce produit est peut-être exonéré de TVA, comme article médical ou gaz domestique. La liste imprimée dans la loi a des trous et suit d'anciens codes : demandez à la douane, et cochez la case si c'est le cas.",
        en: "This product may be VAT-exempt, as a medical item or household gas. The list printed in the law has gaps and follows old codes: ask customs, and tick the box if it is.",
      });
    }
  } else if (regime === "exonere") {
    notes.push({
      fr: "Produit exonéré de TVA : médicament, produit médical ou gaz domestique (code de l'IVA, art. 13 et 14, annexe II). Codes ramenés à la nomenclature 2022, à confirmer.",
      en: "VAT-exempt product: medicine, medical product or household gas (VAT code, art. 13 and 14, Annex II). Codes converted to the 2022 nomenclature, to be confirmed.",
    });
  }

  aConfirmer.push(
    { sigle: "ACI 7 %", libelle: { fr: "Importateur sans comptabilité organisée : remplace l'acompte de 3 %", en: "Importer without organised accounts: replaces the 3% advance" }, taux: 0.07, base, montant: Math.round(base * 0.07), source: TABLE_GW },
    { sigle: "Taxe additionnelle", libelle: { fr: "Importateur inscrit sur la liste des non-déclarants de TVA", en: "Importer on the list of VAT non-filers" }, taux: 0.3, base, montant: Math.round(base * 0.3), source: "Loi n° 4/2022, art. 6" }
  );

  const reference = valeurReference(code);
  if (reference) {
    notes.push({
      fr: `La douane retient pour ce produit une valeur de référence de ${reference.parKg} FCFA par kg (ordre de service ${reference.source}). Saisissez une valeur calculée sur cette base.`,
      en: `Customs uses a reference value of ${reference.parKg} FCFA per kg for this product (service order ${reference.source}). Enter a value worked out on that basis.`,
    });
  }
  if (/^870[1-4]|^8716/.test(code)) {
    notes.push({
      fr: "Véhicule d'occasion : la douane applique une table de valeurs selon l'âge (ordre de service GDGA 38/18, de 2018). La valeur en douane peut donc différer du prix payé.",
      en: "Used vehicle: customs applies a table of values by age (service order GDGA 38/18, from 2018). The customs value may therefore differ from the price paid.",
    });
  }
  notes.push(
    {
      fr: "L'acompte (ACI) se déduit de la contribution industrielle de l'année. Les bagages, les régimes exonérés et les personnes déclarées non imposables par les impôts ne le paient pas.",
      en: "The advance (ACI) is deducted from the year's industrial contribution. Baggage, exempt regimes and persons certified as non-taxable by the tax office do not pay it.",
    },
    {
      fr: "L'assurance des marchandises importées est obligatoire et doit être prise auprès d'un assureur du pays (arrêté n° 90/GMF/2024). Son coût n'est pas compté.",
      en: "Insurance of imported goods is compulsory and must be taken out with a local insurer (Order No. 90/GMF/2024). Its cost is not included.",
    },
    {
      fr: "Selon l'OMC (2017), le personnel des douanes percevait aussi des émoluments, jusqu'à 1,5 % de la valeur CAF. Ce taux est ancien et n'est pas compté.",
      en: "According to the WTO (2017), customs staff also collected fees of up to 1.5% of the CIF value. This rate is old and not included.",
    }
  );

  const totalTaxes = lignes.reduce((s, l) => s + l.montant, 0);
  const acompte: LigneCout = {
    sigle: "ACI",
    libelle: { fr: "Acompte sur la contribution industrielle, importateur avec comptabilité organisée", en: "Advance on the industrial contribution, importer with organised accounts" },
    taux: 0.03,
    base,
    montant: Math.round(base * 0.03),
    source: TABLE_GW,
  };
  const designation = [tarif.libellePosition, tarif.contexte, tarif.designation].map((x) => x.replace(/^[-·/° ]+/, "")).filter(Boolean).join(" · ");
  return { code, designation, valeur: base, valeurRetenue: base, lignes, totalTaxes, acompte, aPayer: totalTaxes + acompte.montant, aConfirmer, texteAConfirmer: TEXTE_GUINEE_BISSAU, notes };
}

const TEXTE_BENIN: Bi = {
  fr: "Ces montants dépendent de l'importateur ou se paient par déclaration. Ils ne s'appliquent pas à tous.",
  en: "These charges depend on the importer or are paid per declaration. They do not apply to everyone.",
};
const BROCHURE_BJ = "Douane du Bénin, brochure « droits et taxes » (2020), p. 27";
const CGI_BJ = (a: string) => `CGI du Bénin 2025, art. ${a}`;

/**
 * Bénin. Prélèvements sur la valeur en douane (brochure de la douane) ; taxe sur les produits
 * spécifiques et taxe sur les véhicules sur la valeur augmentée des droits, hors TVA (CGI, art. 276
 * et 288) ; TVA sur la valeur augmentée de tous les droits, accises comprises (CGI, art. 237).
 */
export function coutImportationBenin(d: DemandeCout): ResultatCout | null {
  const tarif = ligneTec(d.code);
  if (!tarif || tarif.droit === null || !Number.isFinite(d.valeur) || d.valeur <= 0) return null;
  const code = tarif.code;
  const base = d.valeur;
  const notes: Bi[] = [];
  const lignes: LigneCout[] = [];
  const ajouter = (sigle: string, libelle: Bi, taux: number, assiette: number, source: string) => {
    const l = { sigle, libelle, taux, base: assiette, montant: Math.round(assiette * taux), source };
    lignes.push(l);
    return l.montant;
  };

  let total = base;
  total += ajouter("DD", { fr: "Droit de douane", en: "Customs duty" }, tarif.droit, base, "TEC UEMOA 2022, version 4");
  total += ajouter("RS", { fr: "Redevance statistique", en: "Statistical fee" }, 0.01, base, BROCHURE_BJ);
  total += ajouter("PCS", { fr: "Prélèvement communautaire de solidarité (UEMOA)", en: "WAEMU community solidarity levy" }, 0.008, base, BROCHURE_BJ);
  total += ajouter("PC", { fr: "Prélèvement communautaire (CEDEAO)", en: "ECOWAS community levy" }, 0.005, base, BROCHURE_BJ);
  if (d.origine === "HORS_AFRIQUE") total += ajouter("PS", { fr: "Prélèvement de solidarité (Union africaine)", en: "African Union solidarity levy" }, 0.002, base, BROCHURE_BJ);
  total += ajouter("RAU", { fr: "Redevance d'aménagement urbain", en: "Urban development fee" }, 0.005, base, BROCHURE_BJ);

  const horsAccise = total;
  const specifique = produitSpecifiqueBenin(code);
  if (specifique) {
    total += ajouter("TPS", { fr: `Taxe sur les produits spécifiques : ${specifique.produit.fr}`, en: `Specific products tax: ${specifique.produit.en}` }, specifique.taux, horsAccise, CGI_BJ("276 et 277"));
    notes.push({
      fr: "La loi nomme les produits soumis à la taxe sur les produits spécifiques, pas leurs codes : le rattachement de ce code est à confirmer.",
      en: "The law names the products liable to the specific products tax, not their codes: the match for this code needs confirming.",
    });
    if (code.startsWith("2202")) {
      notes.push({
        fr: "Les boissons énergisantes paient 20 % au lieu de 7 % (CGI, art. 277). Le code ne les distingue pas : le taux de 7 % est compté.",
        en: "Energy drinks pay 20% instead of 7% (tax code, art. 277). The code does not single them out: 7% is used.",
      });
    }
  }
  if (code.startsWith("8703") && d.treizeChevaux) {
    total += ajouter("TVT", { fr: "Taxe sur les véhicules de tourisme de 13 chevaux ou plus", en: "Tax on passenger cars of 13 fiscal horsepower or more" }, 0.1, horsAccise, CGI_BJ("285 à 289"));
  }
  if (/^27(10|11)/.test(code)) {
    notes.push({
      fr: "Produit pétrolier : la taxe spécifique unique se paie au litre ou au kilogramme (par exemple 65 FCFA par litre de super, 20 FCFA par litre de gasoil ; CGI, art. 283). Elle n'est pas comptée ici.",
      en: "Petroleum product: the single specific tax is paid per litre or kilogram (for example 65 FCFA per litre of premium petrol, 20 FCFA per litre of diesel; tax code, art. 283). It is not included here.",
    });
  }

  const tva = regimeTvaBenin(code);
  if (tva?.regime === "exonere") {
    notes.push({
      fr: `Produit exonéré de TVA : ${tva.produit.fr} (CGI, art. 229). Rattachement du code à confirmer, la liste du code suivant une ancienne nomenclature ou nommant le produit sans code.`,
      en: `VAT-exempt product: ${tva.produit.en} (tax code, art. 229). Code match to be confirmed, as the list follows an older nomenclature or names the product without a code.`,
    });
  } else if (!d.exonereTva) {
    total += ajouter("TVA", { fr: "Taxe sur la valeur ajoutée", en: "Value added tax" }, 0.18, total, CGI_BJ("237 et 241"));
    if (tva?.regime === "peut-etre") {
      notes.push({
        fr: `Ce produit est peut-être exonéré de TVA : ${tva.produit.fr} (CGI, art. 229). Vérifiez, et cochez la case si c'est le cas.`,
        en: `This product may be VAT-exempt: ${tva.produit.en} (tax code, art. 229). Check, and tick the box if it is.`,
      });
    }
    if (code.startsWith("1006")) {
      notes.push({
        fr: "Le riz n'est exonéré de TVA que s'il est produit au Bénin (CGI, art. 229) : le riz importé la paie.",
        en: "Rice is VAT-exempt only if produced in Benin (tax code, art. 229): imported rice pays it.",
      });
    }
  }

  const totalTaxes = lignes.reduce((s, l) => s + l.montant, 0);
  const tva_ = lignes.find((l) => l.sigle === "TVA")?.montant ?? 0;
  const baseAib = base + totalTaxes - tva_;
  const acompte: LigneCout = {
    sigle: "AIB",
    libelle: { fr: "Acompte sur l'impôt assis sur les bénéfices, importateur avec identifiant fiscal unique (IFU)", en: "Advance on profit tax, importer with a single tax identifier (IFU)" },
    taux: 0.01,
    base: baseAib,
    montant: Math.round(baseAib * 0.01),
    source: CGI_BJ("132"),
  };
  const aConfirmer: LigneCout[] = [
    { sigle: "AIB 10 %", libelle: { fr: "Importateur inconnu au fichier des impôts : remplace l'acompte de 1 %", en: "Importer not on the tax register: replaces the 1% advance" }, taux: 0.1, base: baseAib, montant: Math.round(baseAib * 0.1), source: CGI_BJ("137") },
    { sigle: "RI", libelle: { fr: "Redevance informatique, par déclaration", en: "IT fee, per declaration" }, taux: null, base: null, montant: 10000, source: BROCHURE_BJ },
  ];
  notes.push(
    {
      fr: "Le PCS, le PC et le PS ne s'appliquent qu'aux produits originaires d'un pays hors UEMOA, hors CEDEAO et hors Union africaine, respectivement (brochure de la douane).",
      en: "PCS, PC and PS apply only to goods originating outside WAEMU, ECOWAS and the African Union respectively (customs brochure).",
    },
    {
      fr: "Les taux des prélèvements viennent de la brochure de la douane béninoise de 2020 ; le code des impôts suivi est l'édition 2025. La loi de finances 2026 du Bénin n'est pas encore reprise ici.",
      en: "The levy rates come from the Benin customs brochure of 2020; the tax code used is the 2025 edition. Benin's 2026 finance law is not included here yet.",
    }
  );
  if (code.startsWith("4011")) {
    notes.push({
      fr: "Pour les pneus neufs, la brochure de la douane ajoute une ligne « ECT » de 0,5 % sans en donner le nom ni le texte. Elle n'est pas comptée.",
      en: "For new tyres, the customs brochure adds an \"ECT\" line of 0.5% without giving its name or legal basis. It is not included.",
    });
  }

  const designation = [tarif.libellePosition, tarif.contexte, tarif.designation].map((x) => x.replace(/^[-·/° ]+/, "")).filter(Boolean).join(" · ");
  return { code, designation, valeur: base, valeurRetenue: base, lignes, totalTaxes, acompte, aPayer: totalTaxes + acompte.montant, aConfirmer, texteAConfirmer: TEXTE_BENIN, notes };
}

const TARIF_CI = "Tarif de la douane ivoirienne, mis à jour le 27/03/2026";
const TEXTE_CI: Bi = {
  fr: "Ces taxes figurent au tarif de la douane pour ce produit, mais le document ne donne ni leur base ni leur unité (pourcentage ou montant en francs). Elles ne sont pas comptées.",
  en: "These taxes appear in the customs tariff for this product, but the document gives neither their base nor their unit (percentage or amount in francs). They are not included.",
};

/**
 * Côte d'Ivoire. Droit de douane, prélèvements et taux de TVA lus ligne par ligne dans le tarif de la
 * douane. La base de la TVA (valeur augmentée des droits) est celle des autres États de l'UEMOA :
 * le code des impôts ivoirien n'est pas en base, elle reste à confirmer.
 */
export function coutImportationCoteDIvoire(d: DemandeCout): ResultatCout | null {
  const tarif = ligneTarif(d.code, "CI");
  if (!tarif || tarif.droit === null || !Number.isFinite(d.valeur) || d.valeur <= 0) return null;
  const code = tarif.code;
  const base = d.valeur;
  const lignes: LigneCout[] = [];
  const ajouter = (sigle: string, libelle: Bi, taux: number, assiette: number, source: string) => {
    const l = { sigle, libelle, taux, base: assiette, montant: Math.round(assiette * taux), source };
    lignes.push(l);
    return l.montant;
  };
  let total = base;
  total += ajouter("DD", { fr: "Droit de douane", en: "Customs duty" }, tarif.droit, base, TARIF_CI);
  total += ajouter("RST", { fr: "Redevance statistique", en: "Statistical fee" }, 0.01, base, TARIF_CI);
  total += ajouter("PCS", { fr: "Prélèvement communautaire de solidarité (UEMOA)", en: "WAEMU community solidarity levy" }, 0.008, base, TARIF_CI);
  total += ajouter("PCC", { fr: "Prélèvement communautaire (CEDEAO)", en: "ECOWAS community levy" }, 0.005, base, TARIF_CI);
  if (d.origine === "HORS_AFRIQUE") total += ajouter("PUA", { fr: "Prélèvement de l'Union africaine", en: "African Union levy" }, 0.002, base, TARIF_CI);

  const notes: Bi[] = [];
  if (tarif.tva === null || tarif.tva === undefined) {
    notes.push({ fr: "Le tarif ne donne pas de taux de TVA pour ce code : la TVA n'est pas comptée.", en: "The tariff gives no VAT rate for this code: VAT is not included." });
  } else if (tarif.tva > 0 && !d.exonereTva) {
    ajouter("TVA", { fr: "Taxe sur la valeur ajoutée", en: "Value added tax" }, tarif.tva, total, `${TARIF_CI} (taux) ; base à confirmer`);
  } else if (tarif.tva === 0) {
    notes.push({ fr: "Le tarif de la douane donne une TVA de 0 % pour ce code.", en: "The customs tariff gives 0% VAT for this code." });
  }

  const aConfirmer: LigneCout[] = [];
  const autres = (tarif.autres ?? []).filter((a) => a.valeur !== "0");
  if (autres.length > 0) {
    notes.push({
      fr: `Taxes nationales inscrites au tarif pour ce code, non comptées : ${autres.map((a) => `${a.sigle} ${a.valeur}${SIGLES_CI[a.sigle] ? ` (${SIGLES_CI[a.sigle].fr})` : ""}`).join(", ")}. Le document n'en donne ni la base ni l'unité, ni le sens de tous les sigles.`,
      en: `National taxes listed in the tariff for this code, not included: ${autres.map((a) => `${a.sigle} ${a.valeur}${SIGLES_CI[a.sigle] ? ` (${SIGLES_CI[a.sigle].en})` : ""}`).join(", ")}. The document gives neither their base nor their unit, nor the meaning of every abbreviation.`,
    });
  }
  notes.push(
    {
      fr: "La base de la TVA retenue ici, valeur en douane augmentée des droits et prélèvements, est celle des autres États de l'UEMOA : le code des impôts ivoirien n'a pas pu être lu, elle est à confirmer. Si une taxe nationale s'applique, elle entre aussi dans cette base.",
      en: "The VAT base used here, customs value plus duties and levies, is the one used in the other WAEMU States: the Ivorian tax code could not be read, so it needs confirming. Any national tax that applies also enters this base.",
    },
    {
      fr: "Un acompte d'impôt (AIRSI) est aussi perçu à l'importation ; son taux n'a pas été lu dans un texte officiel : il n'est pas compté.",
      en: "An income tax advance (AIRSI) is also collected on import; its rate was not read in an official text: it is not included.",
    },
    {
      fr: "Le PCS, le PCC et le PUA ne s'appliquent qu'aux produits originaires d'un pays hors UEMOA, hors CEDEAO et hors Union africaine, respectivement.",
      en: "PCS, PCC and PUA apply only to goods originating outside WAEMU, ECOWAS and the African Union respectively.",
    }
  );
  if (tarif.droitCommun !== undefined) {
    notes.push({
      fr: `Le tarif ivoirien donne un droit de ${Math.round(tarif.droit * 100)} % pour ce code, contre ${Math.round(tarif.droitCommun * 100)} % au tarif commun : le taux ivoirien est compté.`,
      en: `The Ivorian tariff gives a ${Math.round(tarif.droit * 100)}% duty for this code, against ${Math.round(tarif.droitCommun * 100)}% in the common tariff: the Ivorian rate is used.`,
    });
  }
  const totalTaxes = lignes.reduce((s, l) => s + l.montant, 0);
  const designation = [tarif.libellePosition, tarif.contexte, tarif.designation].map((x) => x.replace(/^[-·/° ]+/, "")).filter(Boolean).join(" · ");
  return { code, designation, valeur: base, valeurRetenue: base, lignes, totalTaxes, acompte: null, aPayer: totalTaxes, aConfirmer, texteAConfirmer: TEXTE_CI, notes };
}

const TARIF_GN = "Tarif de la douane guinéenne, SH 2022 (février 2024)";
const CGI_GN = (a: string) => `CGI de la Guinée 2022, art. ${a}`;
const TEXTE_GUINEE: Bi = {
  fr: "Ce prélèvement ne frappe que les importateurs non immatriculés à la TVA. Il ne s'applique pas à tous.",
  en: "This levy applies only to importers not registered for VAT. It does not apply to everyone.",
};

/**
 * Guinée. Droit, accise (colonne AC), TVA, RTL, PC et centime additionnel lus dans le tarif de la douane ;
 * accise sur la valeur augmentée des droits hors TVA (CGI, art. 436), TVA sur la valeur augmentée de tous
 * les droits (art. 367), RTL sur la valeur CAF (art. 697).
 */
export function coutImportationGuinee(d: DemandeCout): ResultatCout | null {
  const tarif = ligneTarif(d.code, "GN");
  if (!tarif || tarif.droit === null || !Number.isFinite(d.valeur) || d.valeur <= 0) return null;
  const code = tarif.code;
  const base = d.valeur;
  const lignes: LigneCout[] = [];
  const notes: Bi[] = [];
  const ajouter = (sigle: string, libelle: Bi, taux: number, assiette: number, source: string) => {
    const l = { sigle, libelle, taux, base: assiette, montant: Math.round(assiette * taux), source };
    lignes.push(l);
    return l.montant;
  };
  let total = base;
  total += ajouter("DD", { fr: "Droit de douane", en: "Customs duty" }, tarif.droit, base, TARIF_GN);
  total += ajouter("RTL", { fr: "Redevance de traitement et de liquidation", en: "Processing and assessment fee" }, 0.02, base, `${TARIF_GN} ; ${CGI_GN("697")}`);
  total += ajouter("PC", { fr: "Prélèvement communautaire (CEDEAO)", en: "ECOWAS community levy" }, 0.005, base, TARIF_GN);
  total += ajouter("CA", { fr: "Centime additionnel", en: "Additional centime" }, 0.0025, base, TARIF_GN);

  const ac = tarif.autres?.find((a) => a.sigle === "AC")?.valeur;
  if (ac && ac.includes("%")) {
    const taux = Number(ac.replace(/[^\d,.]/g, "").replace(",", ".")) / 100;
    total += ajouter("AC", { fr: "Droit d'accise", en: "Excise duty" }, taux, total, `${TARIF_GN} (taux, ${CGI_GN("435-II")}) ; ${CGI_GN("436")} (base)`);
  } else if (ac) {
    notes.push({
      fr: `Le tarif donne pour ce produit une accise de ${ac}, sans unité : c'est un montant par quantité (CGI, art. 437), qui n'est pas compté ici.`,
      en: `The tariff gives this product an excise duty of ${ac}, without a unit: it is an amount per quantity (tax code, art. 437), not included here.`,
    });
  }
  if (tarif.tva && !d.exonereTva) {
    ajouter("TVA", { fr: "Taxe sur la valeur ajoutée", en: "Value added tax" }, tarif.tva, total, `${TARIF_GN} (taux) ; ${CGI_GN("367")} (base)`);
  } else if (tarif.tva === 0) {
    notes.push({ fr: "Le tarif de la douane exonère ce produit de TVA.", en: "The customs tariff exempts this product from VAT." });
  }
  const aConfirmer: LigneCout[] = [
    { sigle: "PF 10 %", libelle: { fr: "Prélèvement forfaitaire, importateur non immatriculé à la TVA", en: "Flat-rate levy, importer not registered for VAT" }, taux: 0.1, base, montant: Math.round(base * 0.1), source: CGI_GN("251") },
  ];
  notes.push(
    {
      fr: "Le tarif ne dit pas sur quelle valeur portent le PC et le centime additionnel : la valeur en douane est retenue, comme pour la RTL. À confirmer.",
      en: "The tariff does not say what value PC and the additional centime are charged on: the customs value is used, as for RTL. To be confirmed.",
    },
    {
      fr: "Le code des impôts suivi est l'édition 2022 ; les lois de finances de 2023 à 2026 ne sont pas encore reprises ici.",
      en: "The tax code used is the 2022 edition; the finance laws of 2023 to 2026 are not included here yet.",
    }
  );
  if (tarif.droitCommun !== undefined) {
    notes.push({
      fr: `Le tarif guinéen donne un droit de ${Math.round(tarif.droit * 100)} % pour ce code, contre ${Math.round(tarif.droitCommun * 100)} % au tarif commun : le taux guinéen est compté.`,
      en: `The Guinean tariff gives a ${Math.round(tarif.droit * 100)}% duty for this code, against ${Math.round(tarif.droitCommun * 100)}% in the common tariff: the Guinean rate is used.`,
    });
  }
  const totalTaxes = lignes.reduce((s, l) => s + l.montant, 0);
  const designation = [tarif.libellePosition, tarif.contexte, tarif.designation].map((x) => x.replace(/^[-·/° ]+/, "")).filter(Boolean).join(" · ");
  return { code, designation, valeur: base, valeurRetenue: base, lignes, totalTaxes, acompte: null, aPayer: totalTaxes, aConfirmer, texteAConfirmer: TEXTE_GUINEE, notes };
}

export const coutImportation = (d: DemandeCout) => (d.pays === "BJ" ? coutImportationBenin(d) : d.pays === "CI" ? coutImportationCoteDIvoire(d) : d.pays === "GN" ? coutImportationGuinee(d) : d.pays === "GW" ? coutImportationGuineeBissau(d) : d.pays === "NE" ? coutImportationNiger(d) : d.pays === "ML" ? coutImportationMali(d) : d.pays === "BF" ? coutImportationBurkina(d) : d.pays === "SN" ? coutImportationSenegal(d) : coutImportationTogo(d));

/** Lit une demande dans des paramètres d'adresse. */
export function lireDemande(p: { get(cle: string): string | null }): DemandeCout | null {
  const code = (p.get("code") ?? "").trim().slice(0, 20);
  const nombre = (v: string | null) => Number((v ?? "").replace(/[\s\u202f\u00a0]/g, "").replace(",", "."));
  const valeur = nombre(p.get("valeur"));
  if (!code || !Number.isFinite(valeur) || valeur <= 0 || valeur > 1e13) return null;
  const etats: EtatVehicule[] = ["ELECTRIQUE_NEUF", "NEUF", "1_2_ANS", "3_5_ANS", "PLUS_5_ANS", "USAGE"];
  const poids = nombre(p.get("poids"));
  return {
    pays: PAYS_COUT.find((c) => c === p.get("pays")) ?? "TG",
    mer: p.get("transport") !== "AUTRE",
    code,
    valeur,
    origine: p.get("origine") === "AFRIQUE_HORS_CEDEAO" ? "AFRIQUE_HORS_CEDEAO" : "HORS_AFRIQUE",
    poidsKg: Number.isFinite(poids) && poids > 0 && poids < 1e10 ? poids : undefined,
    etat: etats.find((e) => e === p.get("etat")),
    treizeChevaux: p.get("cv") === "1",
    exonereTva: p.get("exo") === "1",
  };
}
