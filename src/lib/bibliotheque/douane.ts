/**
 * Régimes douaniers communautaires : UEMOA et CEMAC.
 *
 * Seules des valeurs lues dans un texte figurent ici, avec leur source. Le tarif
 * de l'UEMOA vient des tableaux officiels du TEC 2022 (e-docucenter.uemoa.int) ;
 * les nombres de lignes par taux ont été comptés sur ces tableaux. 27 lignes
 * illisibles dans ce document (`lignesCompletees`) viennent des tarifs du Bénin et
 * de la Côte d'Ivoire, qui donnent le même droit. Pour la CEMAC,
 * le nouveau tarif CEEAC n'a été trouvé que dans la presse : ses taux ne sont pas
 * repris, seulement signalés « à collecter ».
 */

import { taxeSpecifiqueSenegal, tvaSenegal } from "@/lib/bibliotheque/accises-senegal";
import { exonerationTvaBurkina, taxeBurkina } from "@/lib/bibliotheque/accises-burkina";
import { acciseNiger, tippNiger, tvaNiger } from "@/lib/bibliotheque/accises-niger";
import { carburantGuineeBissau, iecGuineeBissau, ivaGuineeBissau, tdusGuineeBissau } from "@/lib/bibliotheque/accises-guinee-bissau";
import { taxeMali, tvaMali } from "@/lib/bibliotheque/accises-mali";
import { acciseTogo } from "@/lib/bibliotheque/accises-togo";
import tarifCi from "@/data/douane/tarif-ci-2026.json";
import tarifGn from "@/data/douane/tarif-gn-2022.json";
import ecartsTg from "@/data/douane/tarif-tg-ecarts.json";
import tecUemoa from "@/data/douane/tec-uemoa-2022.json";

export type Prelevement = { sigle: string; libelle: string; taux: number | null; assiette: string; source: string; officielle: boolean };

export type RegimeDouanier = {
  zone: "UEMOA" | "CEMAC";
  etats: string[];
  code: { titre: string; reference: string; date: string; effet: string; structure: string[]; nombreArticles: number | null; url: string | null; lu: boolean };
  tarif: {
    titre: string;
    version: string;
    nomenclature: string;
    url: string | null;
    officiel: boolean;
    /** Taux de droit de douane et nombre de lignes tarifaires à ce taux (null si non lu). */
    bandes: Array<{ taux: number; libelle: string; lignes: number | null }>;
    note: string | null;
  };
  prelevements: Prelevement[];
};

const URL_TEC_UEMOA = "https://e-docucenter.uemoa.int/sites/default/files/2024-09/UEMOA_TEC2022_V4.pdf";

type TecJson = { chapitres: Record<string, string>; positions: Record<string, string>; lignes: Array<[string, string, number, string, string]>; lignesCompletees: string[] };
const TEC = tecUemoa as unknown as TecJson;

function compterBandes(): Map<number, number> {
  const m = new Map<number, number>();
  for (const l of TEC.lignes) m.set(l[2], (m.get(l[2]) ?? 0) + 1);
  return m;
}
const BANDES_UEMOA = compterBandes();

export const REGIMES_DOUANIERS: ReadonlyArray<RegimeDouanier> = [
  {
    zone: "UEMOA",
    etats: ["BJ", "BF", "CI", "GW", "ML", "NE", "SN", "TG"],
    code: {
      titre: "Code des douanes de l'UEMOA",
      reference: "Règlement n° 09/2001/CM/UEMOA portant adoption du Code des douanes de l'Union",
      date: "adopté à Ouagadougou",
      effet: "en vigueur le 1er janvier 2003",
      structure: ["Livre I : cadres organisationnels, procédures et régimes douaniers"],
      nombreArticles: null,
      url: "https://www.wipo.int/wipolex/en/legislation/details/13601",
      lu: false,
    },
    tarif: {
      titre: "Tarif extérieur commun (TEC) de l'UEMOA",
      version: "TEC 2022, version 4",
      nomenclature: "Système harmonisé 2022, codes à 10 chiffres",
      url: URL_TEC_UEMOA,
      officiel: true,
      bandes: [
        { taux: 0, libelle: "Catégorie 0", lignes: BANDES_UEMOA.get(0) ?? 0 },
        { taux: 0.05, libelle: "Catégorie 1", lignes: BANDES_UEMOA.get(5) ?? 0 },
        { taux: 0.1, libelle: "Catégorie 2", lignes: BANDES_UEMOA.get(10) ?? 0 },
        { taux: 0.2, libelle: "Catégorie 3", lignes: BANDES_UEMOA.get(20) ?? 0 },
        { taux: 0.35, libelle: "Catégorie 4", lignes: BANDES_UEMOA.get(35) ?? 0 },
      ],
      note: `${TEC.lignes.length.toLocaleString("fr-FR")} lignes tarifaires, dont ${TEC.lignesCompletees.length} complétées avec les tarifs du Bénin et de la Côte d'Ivoire, qui concordent. Le code 0403.90.99.00 est à 35 % dans ce document et à 20 % dans ces deux tarifs nationaux : à confirmer.`,
    },
    prelevements: [
      { sigle: "RS", libelle: "Redevance statistique", taux: 0.01, assiette: "valeur en douane", source: "TEC 2022, colonne RS (toutes les lignes)", officielle: true },
      { sigle: "PCS", libelle: "Prélèvement communautaire de solidarité (UEMOA)", taux: 0.008, assiette: "valeur en douane", source: "TEC 2022, colonne PCS (toutes les lignes)", officielle: true },
      { sigle: "PC", libelle: "Prélèvement communautaire de la CEDEAO", taux: 0.005, assiette: "valeur en douane", source: "TEC 2022, colonne PC (toutes les lignes)", officielle: true },
    ],
  },
  {
    zone: "CEMAC",
    etats: ["CM", "CF", "CG", "GA", "GQ", "TD"],
    code: {
      titre: "Code des douanes de la CEMAC (révisé)",
      reference: "Règlement n° 05/19-UEAC-010 A-CM-33 portant révision du Code des douanes de la CEMAC",
      date: "signé à N'Djaména le 08/04/2019",
      effet: "prend effet à sa date de signature ; révise le Règlement n° 05/01-UEAC-097-CM-06 du 03/08/2001",
      structure: [
        "Titre I : principes généraux du régime des douanes",
        "Titre II : organisation et fonctionnement du service des douanes",
        "Titre III : conduite des marchandises en douane",
        "Titre IV : magasins et aires de dédouanement",
        "Titre V : opérations de dédouanement",
        "Titre VI : régimes douaniers suspensifs et économiques",
        "Titre VII : zone franche",
        "Titre VIII : dépôt de douane",
        "Titre IX : opérations privilégiées",
        "Titre X : circulation et détention des marchandises à l'intérieur du territoire douanier",
        "Titre XI : navigation",
        "Titre XII : droit de recours douanier",
        "Titre XIII : contentieux",
      ],
      nombreArticles: 492,
      url: "https://www.sgg.cg/txts-droit-reg/CEMAC-Reglement-2019-05-revision-code-douanes.pdf",
      lu: true,
    },
    tarif: {
      titre: "Tarif extérieur commun CEEAC-CEMAC",
      version: "en vigueur au Cameroun depuis le 01/01/2026",
      nomenclature: "Système harmonisé",
      url: null,
      officiel: false,
      bandes: [],
      note:
        "Le texte officiel du nouveau tarif n'a pas encore été collecté. La presse, citant la Direction générale des douanes du Cameroun, annonce des droits de 0 à 40 % selon les produits : ces taux ne sont pas repris tant que le texte n'est pas lu.",
    },
    prelevements: [],
  },
];

export function regimeDe(zone: string): RegimeDouanier | undefined {
  return REGIMES_DOUANIERS.find((r) => r.zone === zone);
}

// ─── Recherche dans le TEC de l'UEMOA ───────────────────────────────────────

export type LigneTarif = {
  code: string;
  designation: string;
  position: string;
  libellePosition: string;
  contexte: string;
  /** Droit de douane ; null si la ligne n'a pas pu être lue dans le tarif national. */
  droit: number | null;
  /** Droit du tarif commun, seulement quand le tarif national s'en écarte. */
  droitCommun?: number;
  /** Togo : droit du tarif CEDEAO de juin 2022 publié par le portail national, quand il diffère du droit retenu. */
  droitPortail?: number;
  /** TVA à l'importation, quand le tarif la donne (null : case vide). */
  tva?: number | null;
  /** Autres droits et taxes propres à la ligne, tels que le document les écrit. */
  autres?: Array<{ sigle: string; valeur: string }>;
};

/** Tarifs consultables : le tarif commun de l'UEMOA, et des tarifs nationaux fondés sur le TEC de la CEDEAO. */
export type CodeTarif = "UEMOA" | "CI" | "GN" | "TG" | "SN" | "BF" | "ML" | "NE" | "GW";
export const TARIFS: ReadonlyArray<{ code: CodeTarif; titre: string; titreEn: string; version: string; versionEn: string; url: string }> = [
  { code: "UEMOA", titre: "UEMOA (tarif commun)", titreEn: "WAEMU (common tariff)", version: "TEC 2022, version 4", versionEn: "CET 2022, version 4", url: URL_TEC_UEMOA },
  {
    code: "CI",
    titre: "Côte d'Ivoire (avec taxes nationales)",
    titreEn: "Côte d'Ivoire (with national taxes)",
    version: "TEC enrichi, 27/03/2026",
    versionEn: "CET with national taxes, 27 March 2026",
    url: "https://www.douanes.ci/info/tec",
  },
  { code: "GN", titre: "Guinée (avec taxes nationales)", titreEn: "Guinea (with national taxes)", version: "TEC SH 2022, publié en février 2024", versionEn: "CET HS 2022, published February 2024", url: "https://dgd.gov.gn/tec/" },
  { code: "GW", titre: "Guinée-Bissau (avec taxes nationales)", titreEn: "Guinea-Bissau (with national taxes)", version: "TEC UEMOA 2022, taxes de la douane bissau-guinéenne (2022 à 2025)", versionEn: "WAEMU CET 2022, Bissau-Guinean customs taxes (2022 to 2025)", url: "https://alfandegas.mef.gw/tabela-resumida-tributos-no-comercio-exterior/" },
  { code: "BF", titre: "Burkina Faso (avec taxes nationales)", titreEn: "Burkina Faso (with national taxes)", version: "TEC UEMOA 2022, taxes du CGI 2026", versionEn: "WAEMU CET 2022, taxes of the 2026 tax code", url: URL_TEC_UEMOA },
  { code: "ML", titre: "Mali (avec taxes nationales)", titreEn: "Mali (with national taxes)", version: "TEC UEMOA 2022, ISCP de novembre 2025, TVA du CGI", versionEn: "WAEMU CET 2022, special tax (ISCP) of November 2025, VAT from the tax code", url: URL_TEC_UEMOA },
  { code: "NE", titre: "Niger (avec taxes nationales)", titreEn: "Niger (with national taxes)", version: "TEC UEMOA 2022, CGI 2026 à jour du 21 août 2026", versionEn: "WAEMU CET 2022, 2026 tax code as amended on 21 August 2026", url: URL_TEC_UEMOA },
  { code: "SN", titre: "Sénégal (avec taxes nationales)", titreEn: "Senegal (with national taxes)", version: "TEC UEMOA 2022, taux de la douane sénégalaise de juillet 2026", versionEn: "WAEMU CET 2022, Senegalese customs rates of July 2026", url: URL_TEC_UEMOA },
  { code: "TG", titre: "Togo (avec taxes nationales)", titreEn: "Togo (with national taxes)", version: "TEC UEMOA 2022, loi de finances 2026", versionEn: "WAEMU CET 2022, 2026 finance law", url: URL_TEC_UEMOA },
];
export const codeTarif = (v: string | null | undefined): CodeTarif => TARIFS.find((t) => t.code === v)?.code ?? "UEMOA";

const LIGNES_CI = tarifCi.lignes as unknown as Record<string, [number, number | null, Record<string, number>?]>;
const ECARTS_TG = ecartsTg.ecarts as Record<string, number>;
const LIGNES_GN = tarifGn.lignes as unknown as Record<string, [number, number, string | null]>;

const sansAccents = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const INDEX = TEC.lignes.map((l) => ({
  ligne: l,
  texte: sansAccents(`${l[0]} ${l[0].replace(/\./g, "")} ${l[1]} ${l[4]} ${TEC.positions[l[3]] ?? ""}`),
}));

/** Retire ce que l'extraction du PDF a collé au libellé : en-tête de page, ou titre de la ligne suivante après « Neufs » et « Usagés ». */
const nettoyerLibelle = (t: string) => t.replace(/\s+Section Section .*$/, "").replace(/^([-·/°]*\s*(?:Neufs|Usagés))\s+-\s.*$/, "$1");
const marque = (t: string) => /^\s*([-·/°]*)/.exec(t)![1];
/** Un contexte de même niveau que la ligne est le libellé d'une ligne voisine, pas celui de son groupe. */
const memeNiveau = (ligne: string, contexte: string) => marque(ligne) !== "" && marque(ligne) === marque(contexte.split(" · ").pop()!);

function versLigne(l: TecJson["lignes"][number], tarif: CodeTarif): LigneTarif {
  const designation = nettoyerLibelle(l[1]);
  const contexte = nettoyerLibelle(l[4]);
  const commune: LigneTarif = { code: l[0], designation, position: l[3], libellePosition: TEC.positions[l[3]] ?? "", contexte: memeNiveau(designation, contexte) ? "" : contexte, droit: l[2] / 100 };
  if (tarif === "UEMOA") return commune;
  if (tarif === "BF") {
    const t = taxeBurkina(l[0]);
    return { ...commune, tva: exonerationTvaBurkina(l[0]) === "oui" ? 0 : 0.18, autres: t ? [{ sigle: "TS", valeur: `${Math.round(t.taux * 100)} %` }] : [] };
  }
  if (tarif === "NE") {
    const a = acciseNiger(l[0]);
    const p = tippNiger(l[0]);
    return {
      ...commune,
      tva: tvaNiger(l[0]),
      autres: [...(a ? [{ sigle: "ACC", valeur: `${Math.round(a.taux * 100)} %` }] : []), ...(p ? [{ sigle: "TIPP", valeur: `${p.montant} F/${p.unite}` }] : [])],
    };
  }
  if (tarif === "GW") {
    const c = carburantGuineeBissau(l[0]);
    const taux = c ? c.iec : iecGuineeBissau(l[0])?.taux;
    return {
      ...commune,
      tva: ivaGuineeBissau(l[0]),
      autres: [...(taux ? [{ sigle: "IEC", valeur: `${Math.round(taux * 100)} %` }] : []), ...(tdusGuineeBissau(l[0]) === "oui" ? [{ sigle: "TDUS", valeur: "2 %" }] : [])],
    };
  }
  if (tarif === "ML") {
    const t = taxeMali(l[0]);
    return { ...commune, tva: tvaMali(l[0]), autres: t ? [{ sigle: "ISCP", valeur: `${Math.round(t.taux * 100)} %` }] : [] };
  }
  if (tarif === "SN") {
    const t = taxeSpecifiqueSenegal(l[0]);
    return { ...commune, tva: tvaSenegal(l[0]), autres: t ? [{ sigle: "TSP", valeur: `${Math.round(t.taux * 100)} %` }] : [] };
  }
  if (tarif === "TG") {
    const p = ECARTS_TG[l[0]];
    const a = acciseTogo(l[0]);
    return { ...commune, ...(p === undefined ? {} : { droitPortail: p / 100 }), tva: 0.18, autres: a ? [{ sigle: "ACC", valeur: `${Math.round(a.taux * 100)} %` }] : [] };
  }
  const ecart = (droit: number) => (droit === l[2] ? {} : { droitCommun: l[2] / 100 });
  if (tarif === "CI") {
    const n = LIGNES_CI[l[0]];
    if (!n) return { ...commune, droit: null };
    const autres = Object.entries(n[2] ?? {}).map(([sigle, v]) => ({ sigle, valeur: v.toLocaleString("fr-FR") }));
    return { ...commune, droit: n[0] / 100, ...ecart(n[0]), tva: n[1] === null ? null : n[1] / 100, autres };
  }
  const n = LIGNES_GN[l[0]];
  if (!n) return { ...commune, droit: null };
  return { ...commune, droit: n[0] / 100, ...ecart(n[0]), tva: n[1] / 100, autres: n[2] ? [{ sigle: "AC", valeur: n[2].replace("%", " %") }] : [] };
}

/**
 * Recherche par code (début de code, avec ou sans points) ou par mots de la
 * désignation (tous les mots doivent figurer). Renvoie au plus `limite` lignes
 * et le nombre total trouvé.
 */
export function rechercherTec(requete: string, limite = 50, tarif: CodeTarif = "UEMOA"): { total: number; lignes: LigneTarif[] } {
  const q = sansAccents(requete.trim());
  if (q.length < 2) return { total: 0, lignes: [] };
  const chiffres = q.replace(/[.\s]/g, "");
  let trouves: typeof INDEX;
  if (/^\d+$/.test(chiffres)) {
    trouves = INDEX.filter((x) => x.ligne[0].replace(/\./g, "").startsWith(chiffres));
  } else {
    const mots = q.split(/\s+/).filter((m) => m.length >= 2);
    trouves = INDEX.filter((x) => mots.every((m) => x.texte.includes(m)));
  }
  return { total: trouves.length, lignes: trouves.slice(0, limite).map((x) => versLigne(x.ligne, tarif)) };
}

export const NOMBRE_LIGNES_TEC_UEMOA = TEC.lignes.length;
export const NOMBRE_LIGNES_LUES: Record<CodeTarif, number> = { UEMOA: TEC.lignes.length, CI: Object.keys(LIGNES_CI).length, GN: Object.keys(LIGNES_GN).length, TG: TEC.lignes.length, SN: TEC.lignes.length, BF: TEC.lignes.length, ML: TEC.lignes.length, NE: TEC.lignes.length, GW: TEC.lignes.length };

/** Ligne du tarif commun, avec l'écart du portail togolais ; code avec ou sans points. */
export function ligneTec(code: string): LigneTarif | null {
  const c = code.replace(/[.\s]/g, "");
  const l = c.length === 10 ? TEC.lignes.find((x) => x[0].replace(/\./g, "") === c) : undefined;
  return l ? versLigne(l, "TG") : null;
}

/** Ligne d'un tarif donné (CI, GN…) ; code avec ou sans points. */
export function ligneTarif(code: string, tarif: CodeTarif): LigneTarif | null {
  const c = code.replace(/[.\s]/g, "");
  const l = c.length === 10 ? TEC.lignes.find((x) => x[0].replace(/\./g, "") === c) : undefined;
  return l ? versLigne(l, tarif) : null;
}

/** Prélèvements portés sur toutes les lignes d'un tarif national ; sens des sigles donné seulement s'il est écrit dans un texte lu. */
export const PRELEVEMENTS_GENERAUX: Record<CodeTarif, { fr: string; en: string }> = {
  UEMOA: {
    fr: "Au droit de douane s'ajoutent la RS (1 %), le PCS (0,8 %) et le prélèvement CEDEAO (0,5 %), puis la TVA et les accises du pays.",
    en: "Customs duty is followed by the statistical fee (1%), the WAEMU solidarity levy (0.8%) and the ECOWAS levy (0.5%), then by the country's VAT and excise duties.",
  },
  CI: {
    fr: "Sur toutes les lignes s'ajoutent la redevance statistique RST (1 %), PCS (0,8 %), PCC (0,5 %) et PUA (0,2 %). Les autres taxes sont reprises telles qu'écrites dans le document : il n'indique ni leur unité (certaines sont des montants en francs, pas des pourcentages), ni le sens de tous les sigles.",
    en: "Every line also bears the statistical fee RST (1%), PCS (0.8%), PCC (0.5%) and PUA (0.2%). Other taxes are shown exactly as written in the document, which states neither their unit (some are amounts in francs, not percentages) nor the meaning of every abbreviation.",
  },
  BF: {
    fr: "S'ajoutent RS (1 %), PCS (0,8 %) et PC (0,5 %). TS : taxe du code des impôts ; la loi nomme les produits, pas les codes, donc le rattachement est à confirmer. TVA : les codes exonérés viennent de la liste du code des impôts (art. 308) ; le matériel solaire est exonéré sur attestation.",
    en: "Every line also bears RS (1%), PCS (0.8%) and PC (0.5%). TS: tax from the tax code; the law names products, not codes, so the match needs confirming. VAT: exempt codes come from the tax code list (art. 308); solar equipment is exempt on presentation of a certificate.",
  },
  GW: {
    fr: "S'ajoutent RS (1 %), PCS (1 % selon la douane bissau-guinéenne, 0,8 % selon le tarif de l'UEMOA) et PC (0,5 %). IEC : accise, aux taux appliqués par la douane depuis mai 2022 ; le code de l'IEC de 2022 en prévoit d'autres. TDUS : 2 % sur les matériaux de construction. TVA (IVA) : 19 %, 10 % ou exonération ; pour le taux de 10 %, la loi nomme les produits sans donner les codes, donc le rattachement est à confirmer.",
    en: "Every line also bears RS (1%), PCS (1% according to Bissau-Guinean customs, 0.8% in the WAEMU tariff) and PC (0.5%). IEC: excise, at the rates customs has applied since May 2022; the 2022 excise code sets different ones. TDUS: 2% on building materials. VAT (IVA): 19%, 10% or exempt; for the 10% rate the law names products without codes, so the match needs confirming.",
  },
  NE: {
    fr: "S'ajoutent RS (1 %), PCS (0,8 %) et le prélèvement de l'AES (0,5 %). ACC : droit d'accise, avec les codes du code des impôts quand il les donne. TIPP : taxe sur les produits pétroliers, par litre ou par kilogramme. TVA : 19 %, 5 % ou exonération ; le « riz de luxe », que la loi ne définit pas, paie 19 %. Depuis fin 2025, un prélèvement de 3 à 12 % frappe aussi les biens dits de luxe ; son texte officiel n'a pas été trouvé.",
    en: "Every line also bears RS (1%), PCS (0.8%) and the AES levy (0.5%). ACC: excise duty, with the tax code's product codes where it gives them. TIPP: petroleum tax, per litre or kilogram. VAT: 19%, 5% or exempt; “luxury rice”, which the law does not define, bears 19%. Since late 2025 a 3 to 12% levy also applies to so-called luxury goods; its official text was not found.",
  },
  ML: {
    fr: "S'ajoutent RS (1 %), PCS (0,8 %) et le prélèvement de l'AES (0,5 %). ISCP : impôt spécial sur certains produits, avec les codes et les taux du décret d'octobre 2025. TVA : la liste des produits exonérés ou à 5 % suit une ancienne nomenclature, convertie ici en codes 2022, à confirmer. Les équipements d'énergie renouvelable ont un régime à part, selon leur usage.",
    en: "Every line also bears RS (1%), PCS (0.8%) and the AES levy (0.5%). ISCP: special tax on certain products, with the codes and rates of the October 2025 decree. VAT: the list of exempt and 5% products follows an older nomenclature, converted here to 2022 codes, to be confirmed. Renewable energy equipment has its own regime, depending on use.",
  },
  SN: {
    fr: "S'ajoutent RS (1 %), PCS (0,8 %), PCC (0,5 %), PROMAD (2 %) et COSEC (0,4 %, voie maritime). TSP : taxe spécifique ; sauf pour les cosmétiques, la loi nomme les produits, pas les codes, donc le rattachement est à confirmer. Des aliments non transformés et des médicaments sont exonérés de TVA.",
    en: "Every line also bears RS (1%), PCS (0.8%), PCC (0.5%), PROMAD (2%) and COSEC (0.4%, by sea). TSP: specific tax; except for cosmetics, the law names products, not codes, so the match needs confirming. Some unprocessed foods and medicines are VAT-exempt.",
  },
  TG: {
    fr: "S'ajoutent RS (1 %), PCS (0,8 %), PC (0,5 %), PUA (0,2 %, origine hors d'Afrique) et PNS (0,5 %, origine hors CEDEAO). ACC : accise ; la loi nomme les produits, pas les codes, donc le rattachement est à confirmer. La TVA à 18 % a des exonérations, listées en annexe du code général des impôts.",
    en: "Every line also bears RS (1%), PCS (0.8%), PC (0.5%), PUA (0.2%, non-African origin) and PNS (0.5%, origin outside ECOWAS). ACC: excise duty; the law names products, not codes, so the match needs confirming. VAT at 18% has exemptions, listed in an annex to the tax code.",
  },
  GN: {
    fr: "S'ajoutent la redevance de traitement des liquidations RTL (2 %), le prélèvement communautaire PC (0,5 %) et le centime additionnel CA (0,25 %), ainsi qu'une colonne DFE (2 %, 3 % sur 10 lignes) que le document ne définit pas. AC : accise, en pourcentage ou en montant sans unité indiquée (produits pétroliers).",
    en: "Every line also bears the processing fee RTL (2%), the community levy PC (0.5%) and the additional centime CA (0.25%), plus a DFE column (2%, 3% on 10 lines) that the document does not define. AC: excise duty, as a percentage or as an amount without a stated unit (petroleum products).",
  },
};

/** Ce qui a été trouvé, État par État, en plus des textes communs. */
export type DouaneNationale = {
  pays: string;
  /** Code des douanes lisible article par article dans la bibliothèque. */
  codeEnLigne: string | null;
  /** Code des impôts en ligne d'où viennent les taxes à l'importation citées. */
  codeImpots?: string | null;
  tarifConsultable: CodeTarif | null;
  texte: { fr: string; en: string };
  url: string | null;
};
export const DOUANES_NATIONALES: ReadonlyArray<DouaneNationale> = [
  {
    pays: "BJ",
    codeEnLigne: "bj-douane",
    tarifConsultable: "UEMOA",
    texte: {
      fr: "Tarif national SH 2022 comparé au tarif commun, ligne à ligne : 6 381 lignes, mêmes droits, sauf 0403.90.99.00 (20 % au lieu de 35 %).",
      en: "National HS 2022 tariff compared with the common tariff line by line: 6,381 lines, same duties, except 0403.90.99.00 (20% instead of 35%).",
    },
    url: "https://douanes.gouv.bj/wp-content/uploads/2025/06/BJ-Tarif-Douanier-SH2022-a-jour_2.0.pdf",
  },
  {
    pays: "CI",
    codeEnLigne: "ci-douane",
    tarifConsultable: "CI",
    texte: {
      fr: "Tarif du 27/03/2026 avec TVA et taxes nationales par produit. Dix droits diffèrent du tarif commun : ils sont signalés dans la recherche.",
      en: "Tariff of 27 March 2026 with VAT and national taxes for each product. Ten duties differ from the common tariff: they are flagged in the search.",
    },
    url: "https://www.douanes.ci/info/tec",
  },
  {
    pays: "GW",
    codeEnLigne: "gw-douane",
    tarifConsultable: "GW",
    texte: {
      fr: "Code des douanes de la CEDEAO (2017, 313 articles), en portugais, publié par la douane bissau-guinéenne ; le code de l'UEMOA est aussi en ligne, en portugais. Les hausses de droits d'avril 2024 sont déjà dans le tarif. TVA, accise, acompte d'impôt et taxe sur les matériaux viennent des lois de 2021 et 2022 et des ordres de service de la douane.",
      en: "ECOWAS customs code (2017, 313 articles), in Portuguese, published by Bissau-Guinean customs; the WAEMU code is also online in Portuguese. The duty increases of April 2024 are already in the tariff. VAT, excise, income tax advance and the building materials tax come from the 2021 and 2022 laws and from customs service orders.",
    },
    url: "https://alfandegas.mef.gw/tabela-resumida-tributos-no-comercio-exterior/",
  },
  {
    pays: "NE",
    codeEnLigne: "ne-douane",
    tarifConsultable: "NE",
    texte: {
      fr: "Code national de 2018 (loi n° 2018-19, 382 articles). TVA, accises, taxe pétrolière et acompte d'impôt viennent du code des impôts 2026, à jour de l'ordonnance du 21 août 2026. Des quotas d'achat local s'imposent à l'importation de certains produits (ordonnance n° 2025-36) ; leur liste n'a pas été trouvée.",
      en: "National code of 2018 (Law No. 2018-19, 382 articles). VAT, excise, petroleum tax and income tax advance come from the 2026 tax code, as amended by the ordinance of 21 August 2026. Importers of certain goods must also buy a quota locally (Ordinance No. 2025-36); the list of goods was not found.",
    },
    url: "https://bwcimplementation.org/sites/default/files/resource/Niger_CustomsCode.pdf",
  },
  {
    pays: "ML",
    codeEnLigne: "ml-douane",
    tarifConsultable: "ML",
    texte: {
      fr: "Code national de 2022 (loi n° 2022-013, 462 articles). Les prélèvements viennent d'une circulaire de la douane de décembre 2022, l'impôt spécial sur certains produits d'un décret d'octobre 2025. Le CGI en ligne s'arrête à 2017 et l'annexe fiscale 2026 n'a pas été trouvée.",
      en: "National code of 2022 (Law No. 2022-013, 462 articles). Levies come from a customs circular of December 2022, the special tax on certain products from a decree of October 2025. The online tax code stops at 2017 and the 2026 tax annex was not found.",
    },
    url: "https://douanes.gouv.ml/sites/default/files/Code_des_douanes_2022_JO.pdf",
  },
  {
    pays: "BF",
    codeEnLigne: "bf-douane",
    tarifConsultable: "BF",
    texte: {
      fr: "Nouveau Code des douanes (loi n° 003-2025/ALT du 24 mars 2025, 474 articles), promulgué le 7 avril 2025. Le texte en ligne est celui de la commission parlementaire, comparé à la loi signée. Les taxes perçues à l'importation viennent du Code général des impôts 2026.",
      en: "New customs code (Law No. 003-2025/ALT of 24 March 2025, 474 articles), promulgated on 7 April 2025. The online text is the parliamentary committee version, compared with the signed law. Taxes charged on imports come from the 2026 tax code.",
    },
    url: "https://www.assembleenationale.bf/loip/383",
  },
  {
    pays: "SN",
    codeEnLigne: "sn-douane",
    tarifConsultable: "SN",
    texte: {
      fr: "Code des douanes de 2014 (loi n° 2014-10, 429 articles) et taux publiés par la douane en juillet 2026. Un nouveau code est en préparation : aucun vote trouvé au 19/12/2026.",
      en: "2014 customs code (Law No. 2014-10, 429 articles) and rates published by customs in July 2026. A new code is being drafted: no vote found as of 19 December 2026.",
    },
    url: "https://douanes.sn/",
  },
  {
    pays: "TG",
    codeEnLigne: "tg-douane",
    tarifConsultable: "TG",
    texte: {
      fr: "Droits et taxes à l'importation lus dans la loi de finances 2026 et le tableau du portail du commerce. Export de noix de cajou : 100 FCFA par kg depuis l'arrêté n° 005 du 20/02/2026. Le code des douanes (loi n° 2018-007, 401 articles) a été lu sur les images du document officiel : deux pages y manquent, donc les articles 372, 373 et 389 à 392.",
      en: "Import duties and taxes read in the 2026 finance law and the trade portal's table. Cashew nut exports: 100 FCFA per kg since Order No. 005 of 20 February 2026. The customs code (Law No. 2018-007, 401 articles) was read from the images of the official document: two pages are missing, hence articles 372, 373 and 389 to 392.",
    },
    url: "https://togotrade.gouv.tg/menu/6",
  },
  {
    pays: "GN",
    codeEnLigne: "gn-douane",
    tarifConsultable: "GN",
    texte: {
      fr: "Hors UEMOA, la Guinée applique le tarif de la CEDEAO : 75 droits diffèrent de ceux de l'UEMOA. 34 lignes, dont certains carburants, n'ont pas pu être lues et sont signalées.",
      en: "Guinea is outside WAEMU but applies the ECOWAS tariff: 75 duties differ from WAEMU's. 34 lines, including some fuels, could not be read and are flagged.",
    },
    url: "https://dgd.gov.gn/tec/",
  },
  {
    pays: "CM",
    codeEnLigne: "cemac-douane",
    codeImpots: "cm-cgi",
    tarifConsultable: null,
    texte: {
      fr: "TVA de 17,5 % (19,25 % avec les centimes communaux) et droit d'accises de 2 à 50 % sur les biens importés (CGI 2026, art. 142). Précompte d'impôt sur la valeur en douane : 2 % au régime du réel, 5 % au régime simplifié ou à l'impôt synthétique, 10 % hors fichier des impôts (art. 21). Nouveau tarif CEEAC-CEMAC appliqué depuis le 1er janvier 2026 selon la douane, texte à collecter.",
      en: "VAT of 17.5% (19.25% with the municipal surcharge) and excise duty from 2 to 50% on imported goods (2026 tax code, art. 142). Income tax advance on the customs value: 2% under the actual regime, 5% under the simplified regime or synthetic tax, 10% for importers unknown to the tax office (art. 21). New ECCAS-CEMAC tariff applied since 1 January 2026 according to customs; text to be collected.",
    },
    url: null,
  },
  {
    pays: "CF",
    codeEnLigne: "cemac-douane",
    codeImpots: "cf-cgi",
    tarifConsultable: null,
    texte: {
      fr: "TVA de 19 %, 5 % sur une liste de produits (CGI mis à jour en 2023, art. 257). Droit d'accises : boissons alcoolisées 25 %, boissons sans alcool 10 %, tabacs 30 %, parfums et cosmétiques 25 % (art. 294). Précompte d'impôt de 3 % sur les importations, calculé sur la valeur en douane plus les droits et taxes hors TVA (art. 166 bis 1).",
      en: "VAT of 19%, 5% on a list of products (tax code updated in 2023, art. 257). Excise duty: alcoholic drinks 25%, soft drinks 10%, tobacco 30%, perfumes and cosmetics 25% (art. 294). Income tax advance of 3% on imports, based on customs value plus duties and taxes other than VAT (art. 166 bis 1).",
    },
    url: null,
  },
  {
    pays: "CG",
    codeEnLigne: "cemac-douane",
    codeImpots: "cg-cgi-1",
    tarifConsultable: null,
    texte: {
      fr: "TVA de 18 % sur la valeur en douane, le droit de douane et le droit d'accises (CGI 2021, textes sur la TVA, art. 13 et 17). Prélèvement de 5 % sur les importations à but commercial, à valoir sur l'impôt (CGI 2021, tome 1).",
      en: "VAT of 18% on the customs value, customs duty and excise duty (2021 tax code, VAT texts, art. 13 and 17). 5% levy on commercial imports, credited against income tax (2021 tax code, volume 1).",
    },
    url: null,
  },
  {
    pays: "GQ",
    codeEnLigne: "cemac-douane",
    codeImpots: null,
    tarifConsultable: null,
    texte: {
      fr: "Le code des douanes de la CEMAC s'applique. Aucun texte douanier national ni taux à l'importation n'a encore été lu.",
      en: "The CEMAC customs code applies. No national customs text or import rate has been read yet.",
    },
    url: null,
  },
  {
    pays: "TD",
    codeEnLigne: "cemac-douane",
    codeImpots: "td-cgi",
    tarifConsultable: null,
    texte: {
      fr: "TVA de 17,5 %, 9 % sur certains produits, calculée sur la valeur en douane plus les droits (CGI 2026, art. 235 et 238). Droit d'accises de 10 à 30 % sur les boissons, tabacs, parfums, cosmétiques et bijoux (loi de finances 2026, art. 44). Précompte d'impôt de 4 %, porté à 15 % pour un importateur non immatriculé (art. 120).",
      en: "VAT of 17.5%, 9% on some products, based on customs value plus duties (2026 tax code, art. 235 and 238). Excise duty from 10 to 30% on drinks, tobacco, perfumes, cosmetics and jewellery (2026 finance law, art. 44). Income tax advance of 4%, raised to 15% for unregistered importers (art. 120).",
    },
    url: null,
  },
  {
    pays: "GA",
    codeEnLigne: "cemac-douane",
    codeImpots: "ga-cgi",
    tarifConsultable: null,
    texte: {
      fr: "TVA de 18 %, 10 % sur certains produits (CGI 2025, art. 216 et 221) ; précompte de 5 % pour les importateurs non assujettis à la TVA (art. 179). Note de la douane gabonaise, antérieure au tarif CEEAC-CEMAC : TCI 1 %, CCI 0,4 %, prélèvement OHADA 0,05 %, contribution Union africaine 0,2 %. Droits de sortie : manganèse et or 3 %, bois 7,5 %, 3 % ou 0 % selon la transformation. À confirmer pour 2026.",
      en: "VAT of 18%, 10% on some products (2025 tax code, art. 216 and 221); 5% advance for importers not subject to VAT (art. 179). Note by Gabon's customs, older than the ECCAS-CEMAC tariff: TCI 1%, CCI 0.4%, OHADA levy 0.05%, African Union contribution 0.2%. Export duties: manganese and gold 3%, timber 7.5%, 3% or 0% depending on processing. To be confirmed for 2026.",
    },
    url: "https://douanes.ga/medias/documents/15/la-fiscalite-douaniere",
  },
  {
    pays: "CD",
    codeEnLigne: "cd-douane",
    tarifConsultable: null,
    texte: {
      fr: "Code de 2010. La douane annonce un tarif SH 2022 mais ne publie pas le fichier : aucun droit par produit n'est affiché.",
      en: "Code of 2010. Customs announces an HS 2022 tariff but does not publish the file: no duty by product is shown.",
    },
    url: "https://faolex.fao.org/docs/pdf/cng207527.pdf",
  },
  {
    pays: "KM",
    codeEnLigne: "km-douane",
    tarifConsultable: null,
    texte: {
      fr: "Code des douanes, version 2024 (loi n° 15-016/AU de 2015, révisée fin 2023, 538 articles). Tarif national SH 2022 lu : 1 410 codes sur 7 526 n'existent pas dans le Système harmonisé. Ses lignes ne sont pas reprises tant que la douane ne l'a pas corrigé ou confirmé.",
      en: "Customs code, 2024 version (Law No. 15-016/AU of 2015, revised in late 2023, 538 articles). National HS 2022 tariff read: 1,410 of its 7,526 codes do not exist in the Harmonized System. Its lines are not shown until customs corrects or confirms them.",
    },
    url: "https://douane.gov.km/douane-comorienne/reglementation/",
  },
];

// ─── Version anglaise (traduction des libellés ; les références légales restent en français) ───

const TITRES_CEMAC_EN = [
  "Title I: general principles of the customs regime",
  "Title II: organisation and operation of the customs service",
  "Title III: conveyance of goods to customs",
  "Title IV: warehouses and clearance areas",
  "Title V: clearance operations",
  "Title VI: suspensive and economic customs procedures",
  "Title VII: free zone",
  "Title VIII: customs deposit",
  "Title IX: privileged operations",
  "Title X: movement and holding of goods within the customs territory",
  "Title XI: shipping",
  "Title XII: customs appeals",
  "Title XIII: litigation",
];

const PRELEVEMENTS_EN: Record<string, string> = {
  RS: "Statistical fee",
  PCS: "Community solidarity levy (WAEMU)",
  PC: "ECOWAS community levy",
};

/** Régime douanier avec ses libellés en anglais. */
export function regimeEnAnglais(r: RegimeDouanier): RegimeDouanier {
  if (r.zone === "UEMOA") {
    return {
      ...r,
      code: { ...r.code, titre: "WAEMU Customs Code", date: "adopted in Ouagadougou", effet: "in force on 1 January 2003", structure: ["Book I: organisational framework, procedures and customs regimes"] },
      tarif: {
        ...r.tarif,
        titre: "WAEMU Common External Tariff (CET)",
        version: "CET 2022, version 4",
        nomenclature: "Harmonized System 2022, 10-digit codes",
        bandes: r.tarif.bandes.map((b) => ({ ...b, libelle: b.libelle.replace("Catégorie", "Category") })),
        note: `${TEC.lignes.length.toLocaleString("en-GB")} tariff lines, ${TEC.lignesCompletees.length} of them completed from the Benin and Côte d'Ivoire tariffs, which agree. Code 0403.90.99.00 is at 35% in this document and at 20% in those two national tariffs: to be confirmed.`,
      },
      prelevements: r.prelevements.map((p) => ({
        ...p,
        libelle: PRELEVEMENTS_EN[p.sigle] ?? p.libelle,
        assiette: "customs value",
        source: `CET 2022, ${p.sigle} column (every line)`,
      })),
    };
  }
  return {
    ...r,
    code: {
      ...r.code,
      titre: "CEMAC Customs Code (revised)",
      date: "signed in N'Djamena on 8 April 2019",
      effet: "effective from its signature date; revises Regulation No. 05/01-UEAC-097-CM-06 of 3 August 2001",
      structure: TITRES_CEMAC_EN,
    },
    tarif: {
      ...r.tarif,
      titre: "ECCAS-CEMAC Common External Tariff",
      version: "applied in Cameroon since 1 January 2026",
      nomenclature: "Harmonized System",
      note: "The official text of the new tariff has not been collected yet. The press, quoting Cameroon's customs administration, reports duties from 0 to 40% depending on the product: those rates are not shown until the text has been read.",
    },
  };
}
