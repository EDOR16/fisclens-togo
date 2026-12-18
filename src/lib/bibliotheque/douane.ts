/**
 * Régimes douaniers communautaires : UEMOA et CEMAC.
 *
 * Seules des valeurs lues dans un texte figurent ici, avec leur source. Le tarif
 * de l'UEMOA vient des tableaux officiels du TEC 2022 (e-docucenter.uemoa.int) ;
 * les nombres de lignes par taux ont été comptés sur ces tableaux. Pour la CEMAC,
 * le nouveau tarif CEEAC n'a été trouvé que dans la presse : ses taux ne sont pas
 * repris, seulement signalés « à collecter ».
 */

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

type TecJson = { chapitres: Record<string, string>; positions: Record<string, string>; lignes: Array<[string, string, number, string, string]> };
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
      note: `${TEC.lignes.length.toLocaleString("fr-FR")} lignes tarifaires lues sur les 6 381 du document.`,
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
      url: null,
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
  droit: number;
};

const sansAccents = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const INDEX = TEC.lignes.map((l) => ({
  ligne: l,
  texte: sansAccents(`${l[0]} ${l[0].replace(/\./g, "")} ${l[1]} ${l[4]} ${TEC.positions[l[3]] ?? ""}`),
}));

function versLigne(l: TecJson["lignes"][number]): LigneTarif {
  return { code: l[0], designation: l[1], position: l[3], libellePosition: TEC.positions[l[3]] ?? "", contexte: l[4], droit: l[2] / 100 };
}

/**
 * Recherche par code (début de code, avec ou sans points) ou par mots de la
 * désignation (tous les mots doivent figurer). Renvoie au plus `limite` lignes
 * et le nombre total trouvé.
 */
export function rechercherTec(requete: string, limite = 50): { total: number; lignes: LigneTarif[] } {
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
  return { total: trouves.length, lignes: trouves.slice(0, limite).map((x) => versLigne(x.ligne)) };
}

export const NOMBRE_LIGNES_TEC_UEMOA = TEC.lignes.length;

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
        note: `${TEC.lignes.length.toLocaleString("en-GB")} tariff lines read out of the 6,381 in the document.`,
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
