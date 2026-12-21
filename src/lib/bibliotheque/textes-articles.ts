/**
 * Codes des impôts et codes des douanes découpés article par article (script
 * scripts/textes/decouper_articles.py) et recherche dans leurs articles.
 *
 * Le texte des articles est celui du document officiel cité, sans réécriture ;
 * le découpage automatique peut laisser des défauts (tableau mal coupé, article
 * fusionné avec une annexe) : seul le document officiel fait foi.
 * Les fichiers sont lus sur disque, à la demande, côté serveur seulement.
 */

import { promises as fs } from "fs";
import path from "path";

export type CodeArticles = {
  id: string;
  /** Code ISO de l'État, ou « CEMAC » pour un texte commun (voir `etats`). */
  pays: string;
  /** États où un texte commun s'applique. */
  etats?: ReadonlyArray<string>;
  titre: string;
  version: string;
  /** Document ou page officielle d'où le texte a été extrait. */
  url: string | null;
  langue: "fr" | "pt" | "es";
  /** Intitulé court, pour les listes. */
  court: string;
  /** Code des douanes : absent de l'inventaire des impôts. */
  douane?: true;
  /** Loi d'un seul impôt, ou livre de procédures : absent de l'inventaire des impôts. */
  unImpot?: true;
  /** Annexe fiscale d'une loi de finances : modifie le code, ne le remplace pas ; absente de l'inventaire. */
  annexe?: true;
};

export const CODES_ARTICLES: ReadonlyArray<CodeArticles> = [
  { id: "tg-cgi", pays: "TG", titre: "Code général des impôts du Togo", version: "loi n° 2018-024, édition 2025 de l'OTR (à jour de la LF 2025 ; les changements de la LF 2026 sont dans les taux)", url: null, langue: "fr", court: "CGI 2025" },
  { id: "tg-lpf", pays: "TG", titre: "Livre des procédures fiscales du Togo", version: "édition 2025 de l'OTR (à jour de la LF 2025)", url: null, langue: "fr", court: "Procédures 2025", unImpot: true },
  { id: "bj-cgi", pays: "BJ", titre: "Code général des impôts du Bénin", version: "loi n° 2021-15, mise à jour de la LF 2026 (loi n° 2025-22 du 8 décembre 2025)", url: "https://apisiteweb.impots.bj//media/6adcbd46ab83b_B%C3%A9nin-Code%20G%C3%A9n%C3%A9ral%20des%20Imp%C3%B4ts%202026.pdf", langue: "fr", court: "CGI 2026" },
  { id: "bf-cgi", pays: "BF", titre: "Code général des impôts du Burkina Faso", version: "loi n° 058-2017/AN, édition 2026 (LF 2026)", url: "https://dgi.bf/wp-content/uploads/2026/10/CGI-2026-v2.pdf", langue: "fr", court: "CGI 2026" },
  { id: "ne-cgi", pays: "NE", titre: "Code général des impôts du Niger", version: "mise à jour LF 2026, articles modifiés le 21/08/2026 intégrés (ordonnance n° 2026-45)", url: "https://www.impots.ne/assets/docs/CODE%20GENERAL%20DES%20IMPOTS%20CGI%202026.pdf", langue: "fr", court: "CGI 2026" },
  { id: "ml-cgi", pays: "ML", titre: "Code général des impôts du Mali", version: "loi n° 06-067, texte de la DGI à jour au 2 août 2017 (modifié depuis par des lois et ordonnances de 2018, 2023 et 2025)", url: "https://dgi.gouv.ml/CGI", langue: "fr", court: "CGI 2017" },
  { id: "sn-cgi", pays: "SN", titre: "Code général des impôts du Sénégal", version: "loi n° 2012-31, CGI annoté mis à jour en janvier 2025", url: "https://www.dgid.sn/storage/docs/CGI-2025.pdf", langue: "fr", court: "CGI 2025" },
  { id: "cm-cgi", pays: "CM", titre: "Code général des impôts du Cameroun", version: "édition 2026 (LF 2026)", url: "https://www.impots.cm/fr/publications/49", langue: "fr", court: "CGI 2026" },
  { id: "ga-cgi", pays: "GA", titre: "Code général des impôts du Gabon", version: "édition 2025", url: "https://dgi.ga/document/code-general-des-impots-2025/", langue: "fr", court: "CGI 2025" },
  { id: "cf-cgi", pays: "CF", titre: "Code général des impôts de Centrafrique", version: "2017, mis à jour en 2023", url: null, langue: "fr", court: "CGI 2023" },
  { id: "td-cgi", pays: "TD", titre: "Code général des impôts du Tchad", version: "édition 2026 (LF 2026)", url: null, langue: "fr", court: "CGI 2026" },
  { id: "cg-cgi-1", pays: "CG", titre: "Code général des impôts du Congo, tome 1", version: "2021", url: null, langue: "fr", court: "CGI, tome 1" },
  { id: "cg-cgi-2", pays: "CG", titre: "Code général des impôts du Congo, tome 2", version: "2021", url: null, langue: "fr", court: "CGI, tome 2" },
  { id: "gn-cgi", pays: "GN", titre: "Code général des impôts de Guinée (Loi L/2021/032/AN)", version: "applicable au 01/01/2022", url: "https://mbudget.gov.gn/wp-content/uploads/Code-General-des-Impots.pdf", langue: "fr", court: "CGI 2022" },
  { id: "cd-code", pays: "CD", titre: "Code des impôts de la RDC", version: "édition 2023", url: "https://dgi.gouv.cd/wp-content/uploads/2025/10/CODE-DES-IMPOTS-2023.pdf", langue: "fr", court: "Code des impôts 2023" },
  { id: "gw-iva", pays: "GW", titre: "Código do IVA de la Guinée-Bissau", version: "loi n° 4/2022, appliquée depuis le 01/01/2025", url: "https://alfandegas.mef.gw/wp-content/uploads/2025/03/IVA-E-LEI-GERAL-TRIBUTARIA.pdf", langue: "pt", court: "IVA 2022", unImpot: true },
  { id: "gw-iec", pays: "GW", titre: "Código do Imposto Especial de Consumo de la Guinée-Bissau (accises)", version: "loi n° 6/2022, publiée en mars 2022", url: "https://alfandegas.mef.gw/wp-content/uploads/2025/03/RGIT-e-IEC-1.pdf", langue: "pt", court: "IEC 2022", unImpot: true },
  { id: "ci-annexe-2026", pays: "CI", titre: "Annexe fiscale 2026 de la Côte d'Ivoire", version: "loi n° 2025-987 du 19/12/2025, exposé des motifs et texte de chaque article", url: "https://www.dgbf.ci/wp-content/uploads/2025/12/Annexe-1-Annexe-Fiscale-2026.pdf", langue: "fr", court: "Annexe fiscale 2026", unImpot: true, annexe: true },
  { id: "cemac-douane", pays: "CEMAC", etats: ["CM", "CF", "CG", "GA", "GQ", "TD"], titre: "Code des douanes de la CEMAC", version: "règlement n° 05/19-UEAC-010 A-CM-33 du 08/04/2019 ; le second « article 24 » du document est ici le 25", url: "https://www.sgg.cg/txts-droit-reg/CEMAC-Reglement-2019-05-revision-code-douanes.pdf", langue: "fr", court: "Code des douanes 2019", douane: true },
  { id: "ci-douane", pays: "CI", titre: "Code des douanes de la Côte d'Ivoire, partie législative", version: "loi n° 2022-975, signée le 20/12/2022, Journal officiel du 21/07/2023", url: "https://www.douanes.ci/sites/default/files/code_de_douanes/Code_des_Douanes_Partie_Partie_Legis.pdf", langue: "fr", court: "Douanes 2022", douane: true },
  { id: "bf-douane", pays: "BF", titre: "Code des douanes du Burkina Faso", version: "loi n° 003-2025/ALT du 24/03/2025 (texte de la commission parlementaire, comparé à la loi signée)", url: "https://www.assembleenationale.bf/storage/Loi/fnyLrzREfP6c8tk0Ef3cz1yaR1cwT05CmcT56Mw2.pdf", langue: "fr", court: "Douanes 2025", douane: true },
  { id: "tg-douane", pays: "TG", titre: "Code des douanes national du Togo", version: "loi n° 2018-007 du 25/06/2018, texte lu sur les images du document officiel (articles 372, 373 et 389 à 392 manquants : deux pages absentes)", url: "https://togotrade.gouv.tg/media/CODE_DES_DOUANES_NATIONAL_2017_3.pdf", langue: "fr", court: "Douanes 2018", douane: true },
  { id: "bj-douane", pays: "BJ", titre: "Code des douanes du Bénin", version: "loi n° 2014-20 du 12/09/2014, édition de décembre 2020 (articles modifiés par les lois de finances 2016 à 2021)", url: null, langue: "fr", court: "Douanes 2020", douane: true },
  { id: "bj-douane-cedeao", pays: "BJ", titre: "Code des douanes de la CEDEAO, version française publiée par le Bénin", version: "acte additionnel A/SA.2/12/17 du 16/12/2017", url: null, langue: "fr", court: "Douanes CEDEAO 2017", douane: true },
  { id: "sn-douane", pays: "SN", titre: "Code des douanes du Sénégal", version: "loi n° 2014-10 du 28/02/2014", url: "https://douanes.sn/wp-content/uploads/2024/08/Code_Des_Douanes-1.pdf", langue: "fr", court: "Douanes 2014", douane: true },
  { id: "ml-douane", pays: "ML", titre: "Code des douanes du Mali", version: "loi n° 2022-013 du 23/06/2022", url: "https://douanes.gouv.ml/sites/default/files/Code_des_douanes_2022_JO.pdf", langue: "fr", court: "Douanes 2022", douane: true },
  { id: "ne-douane", pays: "NE", titre: "Code des douanes du Niger", version: "loi n° 2018-19 du 27/04/2018", url: "https://bwcimplementation.org/sites/default/files/resource/Niger_CustomsCode.pdf", langue: "fr", court: "Douanes 2018", douane: true },
  { id: "gw-douane", pays: "GW", titre: "Code des douanes de la CEDEAO, version portugaise publiée par la Guinée-Bissau", version: "août 2017 (l'article 85 manque dans le document)", url: "https://alfandegas.mef.gw/wp-content/uploads/2025/03/Codigo_Alfandega_CEDEAO_10_2017.pdf", langue: "pt", court: "Douanes CEDEAO 2017", douane: true },
  { id: "gw-douane-uemoa", pays: "GW", titre: "Code des douanes de l'UEMOA, version portugaise publiée par la Guinée-Bissau", version: "règlement n° 09/2001/CM/UEMOA (l'article 56 manque dans le document)", url: "https://alfandegas.mef.gw/wp-content/uploads/2025/03/Codigo-Aduaneiro-Uemoa.pdf", langue: "pt", court: "Douanes UEMOA", douane: true },
  { id: "gn-douane", pays: "GN", titre: "Code des douanes de Guinée", version: "loi L/2015/007/AN du 25/05/2015", url: "https://dgd.gov.gn/wp-content/uploads/2024/02/CODE-DES-DOUANESDE-GUINEE.pdf", langue: "fr", court: "Douanes 2015", douane: true },
  { id: "cd-douane", pays: "CD", titre: "Code des douanes de la RDC", version: "ordonnance-loi n° 10/002 du 20/08/2010", url: "https://faolex.fao.org/docs/pdf/cng207527.pdf", langue: "fr", court: "Douanes 2010", douane: true },
  { id: "km-douane", pays: "KM", titre: "Code des douanes de l'Union des Comores", version: "loi n° 15-016/AU du 28/12/2015, révisée par la loi n° 23-022/AU du 26/12/2023 (version 2024, sans les arrêtés d'application)", url: "https://justice.gouv.km/wp-content/uploads/2025/03/code_des_douanes_union_des_comores_2024.pdf", langue: "fr", court: "Douanes 2024", douane: true },
];

export function codeArticles(id: string): CodeArticles | undefined {
  return CODES_ARTICLES.find((c) => c.id === id);
}

export function codesDuPays(pays: string): CodeArticles[] {
  return CODES_ARTICLES.filter((c) => c.pays === pays || c.etats?.includes(pays));
}

export type Article = { index: number; numero: string; chemin: string; texte: string };

type Charge = { articles: Article[]; normalises: string[] };
const cache = new Map<string, Promise<Charge>>();

const normaliser = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** « 1er » et « 1 », « 97 A » et « 97 a » désignent le même article. */
const cleNumero = (s: string) => normaliser(s).trim().replace(/\s+/g, " ").replace(/^1\s?er$/, "1");

async function charger(id: string): Promise<Charge> {
  if (!codeArticles(id)) throw new Error(`Code inconnu : ${id}`);
  let p = cache.get(id);
  if (!p) {
    p = fs.readFile(path.join(process.cwd(), "src/data/textes", `${id}.json`), "utf-8").then((brut) => {
      const d = JSON.parse(brut) as { articles: Array<[string, string, string]> };
      const articles = d.articles.map(([numero, chemin, texte], index) => ({ index, numero, chemin, texte }));
      return { articles, normalises: articles.map((a) => normaliser(`${a.numero} ${a.chemin} ${a.texte}`)) };
    });
    cache.set(id, p);
  }
  return p;
}

export async function articlesDuCode(id: string): Promise<Article[]> {
  return (await charger(id)).articles;
}

export async function articleDuCode(id: string, index: number): Promise<{ article: Article; total: number } | null> {
  const { articles } = await charger(id);
  const article = articles[index];
  return article ? { article, total: articles.length } : null;
}

/** Sommaire : intitulés successifs et articles qu'ils contiennent. */
export async function sommaire(id: string): Promise<Array<{ chemin: string; articles: Array<{ index: number; numero: string }> }>> {
  const groupes: Array<{ chemin: string; articles: Array<{ index: number; numero: string }> }> = [];
  for (const a of await articlesDuCode(id)) {
    const dernier = groupes.at(-1);
    if (dernier && dernier.chemin === a.chemin) dernier.articles.push({ index: a.index, numero: a.numero });
    else groupes.push({ chemin: a.chemin, articles: [{ index: a.index, numero: a.numero }] });
  }
  return groupes;
}

export type ResultatRecherche = {
  code: string;
  pays: string;
  /** Intitulé court du texte d'où vient l'article. */
  court: string;
  index: number;
  numero: string;
  chemin: string;
  extrait: string;
  score: number;
};

function extrait(texte: string, mots: string[]): string {
  const n = normaliser(texte);
  const pos = Math.max(0, Math.min(...mots.map((m) => n.indexOf(m)).filter((p) => p >= 0)));
  const debut = Math.max(0, pos - 120);
  const fin = Math.min(texte.length, pos + 240);
  return `${debut > 0 ? "…" : ""}${texte.slice(debut, fin).replace(/\s+/g, " ").trim()}${fin < texte.length ? "…" : ""}`;
}

/**
 * Recherche dans un code, dans ceux d'un pays ou dans tous. « 229 », « article 229 »
 * ou « art. 229 » cherche le numéro (parNumero) ; sinon tous les mots (2 lettres ou plus) doivent
 * figurer dans l'article. Les articles où les mots reviennent le plus, ou qui
 * figurent dans l'intitulé, viennent en premier.
 */
export async function rechercherArticles(
  requete: string,
  options: { codes?: string[]; limite?: number } = {}
): Promise<{ total: number; resultats: ResultatRecherche[]; parNumero?: boolean }> {
  const q = normaliser(requete.trim()).slice(0, 120);
  const ids = options.codes?.length ? options.codes.filter((c) => codeArticles(c)) : CODES_ARTICLES.map((c) => c.id);
  const limite = options.limite ?? 20;
  if (q.length < 2 && !/\d/.test(q)) return { total: 0, resultats: [] };

  const trouves: ResultatRecherche[] = [];
  // Un numéro seul, avec ou sans « article » : les articles qui portent exactement ce numéro.
  const cible = cleNumero(q.replace(/^(?:article|art)\b\.?\s*/, ""));
  if (/\d/.test(cible) && cible.length <= 20) {
    for (const id of ids) {
      const { pays, court } = codeArticles(id)!;
      for (const a of (await charger(id)).articles) {
        if (cleNumero(a.numero) === cible) {
          trouves.push({ code: id, pays, court, index: a.index, numero: a.numero, chemin: a.chemin, extrait: a.texte.slice(0, 300), score: 100 });
        }
      }
    }
    if (trouves.length) return { total: trouves.length, resultats: trouves.slice(0, limite), parNumero: true };
    if (/^(?:article|art)\b\.?\s*[lp]?\s*\d+(?:\s*(?:bis|ter|quater))?$/.test(q)) return { total: 0, resultats: [], parNumero: true };
  }
  for (const id of ids) {
    const meta = codeArticles(id)!;
    const { articles, normalises } = await charger(id);
    const mots = q.split(/[^a-z0-9%]+/).filter((m) => m.length >= 2);
    if (!mots.length) continue;
    normalises.forEach((t, i) => {
      if (!mots.every((m) => t.includes(m))) return;
      const a = articles[i];
      const chemin = normaliser(a.chemin);
      let score = 0;
      for (const m of mots) {
        score += Math.min(10, t.split(m).length - 1);
        if (chemin.includes(m)) score += 5;
      }
      if (t.includes(q)) score += 10;
      trouves.push({ code: id, pays: meta.pays, court: meta.court, index: i, numero: a.numero, chemin: a.chemin, extrait: extrait(a.texte, mots), score });
    });
  }
  trouves.sort((a, b) => b.score - a.score || a.code.localeCompare(b.code) || a.index - b.index);
  return { total: trouves.length, resultats: trouves.slice(0, limite) };
}
