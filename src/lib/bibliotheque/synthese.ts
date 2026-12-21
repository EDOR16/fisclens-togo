/**
 * Synthèse d'une fiche pays, en français ou en anglais, rédigée uniquement à
 * partir des données enregistrées (registre, règles, comparateur, textes).
 * Aucun chiffre n'est ajouté : si une règle manque, la synthèse le dit.
 *
 * La partie publique ne cite que les thèmes gratuits (TVA, IS) ; les autres
 * thèmes sont seulement signalés comme enregistrés.
 */

import { paysParCode, type ZoneCode } from "@/lib/pays/registre";
import { THEMES, comparer, type CodeTheme, type LigneComparaison, type StatistiquesZone } from "@/lib/bibliotheque/comparateur";
import { reglesDuPays } from "@/lib/pays/regles-pays";
import { PARAMETRES_BIBLIOTHEQUE } from "@/lib/bibliotheque/regles-hors-zone";
import { ABONNEMENT_BIBLIOTHEQUE } from "@/lib/bibliotheque/acces";
import { TEXTES } from "@/lib/bibliotheque/sources";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";

export type Langue = "fr" | "en";

export { NOMS_ANGLAIS };

/** Noms anglais qui prennent l'article en début de phrase. */
const AVEC_ARTICLE = new Set(["CF", "CG", "CD", "KM"]);

export const MONNAIES: Record<string, { fr: string; en: string }> = {
  XOF: { fr: "franc CFA de l'Afrique de l'Ouest (XOF)", en: "West African CFA franc (XOF)" },
  XAF: { fr: "franc CFA de l'Afrique centrale (XAF)", en: "Central African CFA franc (XAF)" },
  GNF: { fr: "franc guinéen (GNF)", en: "Guinean franc (GNF)" },
  CDF: { fr: "franc congolais (CDF)", en: "Congolese franc (CDF)" },
  KMF: { fr: "franc comorien (KMF)", en: "Comorian franc (KMF)" },
};

const ZONES_TEXTE: Record<ZoneCode, { fr: string; en: string }> = {
  UEMOA: {
    fr: "membre de l'Union économique et monétaire ouest-africaine (UEMOA), dont les directives encadrent la TVA et l'impôt sur les sociétés et qui applique un code des douanes et un tarif extérieur communs",
    en: "a member of the West African Economic and Monetary Union (WAEMU/UEMOA), whose directives set common ranges for VAT and corporate income tax and which applies a common customs code and external tariff",
  },
  CEMAC: {
    fr: "membre de la Communauté économique et monétaire de l'Afrique centrale (CEMAC), qui harmonise une partie de la fiscalité et applique un code des douanes commun",
    en: "a member of the Central African Economic and Monetary Community (CEMAC), which harmonises part of the tax system and applies a common customs code",
  },
  HORS_ZONE: {
    fr: "membre de l'OHADA sans appartenir à l'UEMOA ni à la CEMAC : sa fiscalité ne suit aucune directive d'union",
    en: "an OHADA member outside both WAEMU and CEMAC, so its tax system follows no union directive",
  },
};

export const LIBELLES_THEMES_EN: Record<CodeTheme, string> = {
  TVA_NORMAL: "Standard VAT rate",
  IS: "Corporate income tax rate",
  TVA_REDUIT: "Reduced VAT rate",
  IMPOT_MINIMUM_TAUX: "Minimum tax, rate",
  IMPOT_MINIMUM_PLANCHER: "Minimum tax, floor amount",
  IMPOT_SALAIRES: "Employment income tax, top rate",
  COTISATIONS_SALARIALES: "Social contributions, employee share",
  COTISATIONS_PATRONALES: "Social contributions, employer share",
};

export const DESCRIPTIONS_THEMES_EN: Record<CodeTheme, string> = {
  TVA_NORMAL: "Standard rate of value added tax.",
  IS: "Standard rate of the tax on company profits.",
  TVA_REDUIT: "Reduced VAT rate, where the State provides one.",
  IMPOT_MINIMUM_TAUX: "Minimum tax due even when the company makes a loss (IMF, MFP, minimum de perception…), as a percentage of turnover or income.",
  IMPOT_MINIMUM_PLANCHER: "Lowest amount of the minimum tax, where there is one.",
  IMPOT_SALAIRES: "Scale of the tax on wages and salaries (IRPP, ITS, IR, IP); the comparison uses the rate of the top bracket.",
  COTISATIONS_SALARIALES: "Total social contribution rates withheld from salaries (excluding company-specific contributions).",
  COTISATIONS_PATRONALES: "Total social contribution rates paid by the employer (occupational risk at its lowest rate or not included).",
};

const pct = (t: number, l: Langue) =>
  l === "fr"
    ? `${(Math.round(t * 1e6) / 1e4).toLocaleString("fr-FR", { maximumFractionDigits: 4 })} %`
    : `${(Math.round(t * 1e6) / 1e4).toLocaleString("en-GB", { maximumFractionDigits: 4 })}%`;

export type ChiffreCle = {
  theme: CodeTheme;
  libelle: string;
  valeur: string | null;
  /** Ce qui s'ajoute au taux (centimes additionnels). */
  complement: string | null;
  reference: string | null;
  position: string | null;
};

export type Synthese = {
  code: string;
  langue: Langue;
  nom: string;
  paragraphes: string[];
  chiffres: ChiffreCle[];
  /** Thèmes payants pour lesquels une valeur est enregistrée. */
  autresThemes: string[];
  nombreRegles: number;
  nombreValidees: number;
  nombreTextes: number;
};

const DE_ZONE: Record<string, string> = { UEMOA: "de l'UEMOA", CEMAC: "de la CEMAC" };
const ZONE_EN: Record<string, string> = { UEMOA: "WAEMU", CEMAC: "CEMAC" };

/** Sujets courts pour signaler les thèmes réservés aux abonnés. */
const SUJETS: Partial<Record<CodeTheme, { fr: string; en: string }>> = {
  TVA_REDUIT: { fr: "taux réduit de TVA", en: "reduced VAT rate" },
  IMPOT_MINIMUM_TAUX: { fr: "impôt minimum", en: "minimum tax" },
  IMPOT_MINIMUM_PLANCHER: { fr: "impôt minimum", en: "minimum tax" },
  IMPOT_SALAIRES: { fr: "barème de l'impôt sur les salaires", en: "employment income tax scale" },
  COTISATIONS_SALARIALES: { fr: "cotisations sociales", en: "social contributions" },
  COTISATIONS_PATRONALES: { fr: "cotisations sociales", en: "social contributions" },
};

function position(l: LigneComparaison, z: StatistiquesZone | undefined, langue: Langue): string | null {
  const fr = langue === "fr";
  const zfr = DE_ZONE[l.pays.zone] ?? "";
  const zen = ZONE_EN[l.pays.zone] ?? l.pays.zone;
  switch (l.divergence) {
    case "CONFORME":
      return fr ? `valeur la plus courante ${zfr}` : `the most common value in ${zen}`;
    case "AU_DESSUS":
    case "EN_DESSOUS": {
      const ref = z?.courantes.map((c) => pct(c, langue)).join(fr ? " ou " : " or ");
      if (l.divergence === "AU_DESSUS") return fr ? `au-dessus de la valeur la plus courante ${zfr} (${ref})` : `above the most common value in ${zen} (${ref})`;
      return fr ? `en dessous de la valeur la plus courante ${zfr} (${ref})` : `below the most common value in ${zen} (${ref})`;
    }
    case "HORS_NORME":
      return fr
        ? `hors de la fourchette ${z?.norme?.reference} (${pct(z!.norme!.min, langue)} à ${pct(z!.norme!.max, langue)})`
        : `outside the range set by ${z?.norme?.reference} (${pct(z!.norme!.min, langue)} to ${pct(z!.norme!.max, langue)})`;
    default:
      return null;
  }
}

export function synthesePays(code: string, langue: Langue, date: string): Synthese | null {
  const pays = paysParCode(code);
  if (!pays) return null;
  const fr = langue === "fr";
  const nom = fr ? pays.nom : (NOMS_ANGLAIS[pays.code] ?? pays.nom);
  const regles = reglesDuPays(pays.code, date, PARAMETRES_BIBLIOTHEQUE);
  const monnaie = MONNAIES[pays.monnaie]?.[langue] ?? pays.monnaie;
  const nombreTextes = TEXTES.filter((t) => t.portee === pays.code).length;

  const chiffres: ChiffreCle[] = [];
  const autresThemes: string[] = [];
  for (const theme of THEMES) {
    const c = comparer(theme.code, date, [pays.code]);
    const l = c.lignes[0];
    if (!theme.gratuit) {
      const sujet = SUJETS[theme.code]?.[langue];
      if (sujet && l?.valeur !== null && l?.valeur !== undefined && !autresThemes.includes(sujet)) autresThemes.push(sujet);
      continue;
    }
    let valeur: string | null = null;
    let complement: string | null = null;
    if (l && l.valeur !== null) {
      valeur = pct(l.valeur, langue);
      if (l.centimes !== null) {
        const total = pct(Math.round(l.valeur * (1 + l.centimes) * 1e6) / 1e6, langue);
        complement = fr
          ? `plus ${pct(l.centimes, langue)} de centimes additionnels, soit ${total}`
          : `plus ${pct(l.centimes, langue)} additional surcharge (centimes additionnels), ${total} in total`;
      }
    }
    chiffres.push({
      theme: theme.code,
      libelle: fr ? theme.libelle : LIBELLES_THEMES_EN[theme.code],
      valeur,
      complement,
      reference: l?.reference ?? null,
      position: l ? position(l, c.zones.find((z) => z.zone === pays.zone), langue) : null,
    });
  }

  const paragraphes: string[] = [];
  const admin = pays.administrationFiscale;
  paragraphes.push(
    fr
      ? `${nom} : État ${ZONES_TEXTE[pays.zone].fr}. Comme dans tous les États de l'OHADA, la comptabilité y suit le SYSCOHADA révisé. Monnaie : ${monnaie}.${admin ? ` Administration fiscale : ${admin}.` : ""}`
      : `${AVEC_ARTICLE.has(pays.code) ? "The " : ""}${nom} is ${ZONES_TEXTE[pays.zone].en}. As in every OHADA State, accounts are kept under the revised SYSCOHADA framework. Currency: ${monnaie}.${admin ? ` Tax administration: ${admin}.` : ""}`
  );

  const phrases = chiffres
    .filter((c) => c.valeur)
    .map((c) => {
      const pos = c.position ? ` (${c.position})` : "";
      const plus = c.complement ? `, ${c.complement}` : "";
      return fr ? `${c.libelle} : ${c.valeur}${plus}${pos}.` : `${c.libelle}: ${c.valeur}${plus}${pos}.`;
    });
  if (phrases.length) paragraphes.push(phrases.join(" "));

  if (regles.nombreRegles === 0) {
    paragraphes.push(
      fr
        ? "Aucune règle n'est encore enregistrée pour cet État : son code des impôts à jour n'a pas été trouvé dans une source officielle."
        : "No rules are recorded for this State yet: its current tax code has not been found in an official source."
    );
  } else {
    const valid =
      regles.nombreValidees === 0
        ? fr
          ? "aucune n'a encore été relue par un professionnel du pays"
          : "none has yet been reviewed by a local tax professional"
        : fr
          ? `${regles.nombreValidees} validée(s) par un professionnel du pays`
          : `${regles.nombreValidees} reviewed by a local tax professional`;
    paragraphes.push(
      fr
        ? `${regles.nombreRegles} règles datées et sourcées sont enregistrées ; ${valid}.${autresThemes.length ? ` Également enregistrés${ABONNEMENT_BIBLIOTHEQUE ? ", pour les abonnés" : ""} : ${autresThemes.join(", ")}.` : ""}`
        : `${regles.nombreRegles} dated, sourced rules are recorded; ${valid}.${autresThemes.length ? ` Also recorded${ABONNEMENT_BIBLIOTHEQUE ? ", for subscribers" : ""}: ${autresThemes.join(", ")}.` : ""}`
    );
  }

  return { code: pays.code, langue, nom, paragraphes, chiffres, autresThemes, nombreRegles: regles.nombreRegles, nombreValidees: regles.nombreValidees, nombreTextes };
}
