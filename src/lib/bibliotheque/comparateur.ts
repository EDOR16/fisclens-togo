/**
 * Comparateur fiscal entre États de l'OHADA.
 *
 * Met côte à côte, pour un thème, la valeur enregistrée dans chaque pays (taux,
 * minimum, barème, cotisations), sa référence légale et son statut de
 * validation, puis signale les divergences : écart à la valeur la plus courante
 * de la zone et, quand elle existe, sortie de la fourchette communautaire.
 * Rien n'est calculé pour une entreprise : seules des règles sont comparées.
 */

import type { CleParametre, ParametreDate, Tranche } from "@/lib/pays/parametres";
import { PARAMETRES_BIBLIOTHEQUE } from "@/lib/bibliotheque/regles-hors-zone";
import { PAYS_OHADA, type Pays, type ZoneCode } from "@/lib/pays/registre";
import { MOTEURS, MOTEURS_EN_PREPARATION } from "@/lib/fiscal/moteur";
import { valeurAffichee } from "@/lib/pays/regles-pays";

export type CodeTheme =
  | "TVA_NORMAL"
  | "IS"
  | "TVA_REDUIT"
  | "IMPOT_MINIMUM_TAUX"
  | "IMPOT_MINIMUM_PLANCHER"
  | "IMPOT_SALAIRES"
  | "COTISATIONS_SALARIALES"
  | "COTISATIONS_PATRONALES";

export type Theme = {
  code: CodeTheme;
  libelle: string;
  description: string;
  /** Consultable sans abonnement. */
  gratuit: boolean;
  /** Clés possibles, dans l'ordre de préférence (les pays nomment différemment). */
  cles?: CleParametre[];
  /** Comment lire la valeur numérique comparée. */
  mesure: "TAUX" | "MONTANT" | "TAUX_MARGINAL";
};

export const THEMES: ReadonlyArray<Theme> = [
  { code: "TVA_NORMAL", libelle: "TVA, taux normal", description: "Taux de droit commun de la taxe sur la valeur ajoutée.", gratuit: true, cles: ["TVA_TAUX_NORMAL"], mesure: "TAUX" },
  { code: "IS", libelle: "Impôt sur les sociétés", description: "Taux de droit commun de l'impôt sur les bénéfices des sociétés.", gratuit: true, cles: ["IS_TAUX"], mesure: "TAUX" },
  { code: "TVA_REDUIT", libelle: "TVA, taux réduit", description: "Taux réduit, quand le pays en prévoit un.", gratuit: false, cles: ["TVA_TAUX_REDUIT"], mesure: "TAUX" },
  { code: "IMPOT_MINIMUM_TAUX", libelle: "Impôt minimum, taux", description: "Minimum dû même en cas de perte (IMF, MFP, minimum de perception…), en pourcentage du chiffre d'affaires ou des produits.", gratuit: false, cles: ["IMPOT_MINIMUM_TAUX", "MFP_TAUX"], mesure: "TAUX" },
  { code: "IMPOT_MINIMUM_PLANCHER", libelle: "Impôt minimum, montant plancher", description: "Montant minimal de l'impôt minimum, quand il existe.", gratuit: false, cles: ["IMPOT_MINIMUM_PLANCHER", "MFP_MINIMUM"], mesure: "MONTANT" },
  { code: "IMPOT_SALAIRES", libelle: "Impôt sur les salaires, barème", description: "Barème de l'impôt sur les traitements et salaires (IRPP, ITS, IR, IP) ; la comparaison porte sur le taux de la dernière tranche.", gratuit: false, cles: ["IRPP_BAREME_ANNUEL", "ITS_BAREME_ANNUEL", "IR_BAREME_ANNUEL", "ITS_BAREME_MENSUEL"], mesure: "TAUX_MARGINAL" },
  { code: "COTISATIONS_SALARIALES", libelle: "Cotisations sociales, part salariale", description: "Total des taux de cotisation retenus sur le salaire (hors cotisations propres à l'entreprise).", gratuit: false, mesure: "TAUX" },
  { code: "COTISATIONS_PATRONALES", libelle: "Cotisations sociales, part patronale", description: "Total des taux de cotisation à la charge de l'employeur (risques professionnels au taux minimal ou non compris).", gratuit: false, mesure: "TAUX" },
];

export function themeParCode(code: string | null | undefined): Theme | undefined {
  return THEMES.find((t) => t.code === code);
}

/**
 * Fourchettes fixées par les directives communautaires, pour la zone qui en a.
 * À faire valider comme le reste ; seules les fourchettes connues avec certitude
 * sont reprises.
 */
export const NORMES_COMMUNAUTAIRES: ReadonlyArray<{ zone: ZoneCode; theme: CodeTheme; min: number; max: number; reference: string }> = [
  { zone: "UEMOA", theme: "TVA_NORMAL", min: 0.15, max: 0.2, reference: "Directive n° 02/2009/CM/UEMOA" },
  { zone: "UEMOA", theme: "IS", min: 0.25, max: 0.3, reference: "Directive n° 08/2008/CM/UEMOA" },
];

/** HORS_UNION : État sans union fiscale (Guinée, RDC, Comores), donc sans valeur de zone à laquelle se comparer. */
export type Divergence = "CONFORME" | "AU_DESSUS" | "EN_DESSOUS" | "HORS_NORME" | "HORS_UNION" | "ABSENT";

export type LigneComparaison = {
  pays: Pick<Pays, "code" | "nom" | "zone">;
  valeur: number | null;
  affichage: string;
  reference: string | null;
  valide: boolean;
  /** Position par rapport à la valeur la plus courante de la zone, ou à la norme communautaire. */
  divergence: Divergence;
  /** Précision utile à la comparaison (ex. centimes additionnels en sus du taux). */
  note: string | null;
  /** Taux des centimes additionnels perçus en sus, quand il y en a. */
  centimes: number | null;
};

export type StatistiquesZone = {
  zone: ZoneCode;
  nombre: number;
  min: number | null;
  max: number | null;
  /** Valeurs les plus fréquentes dans la zone (plusieurs en cas d'égalité). */
  courantes: number[];
  norme: { min: number; max: number; reference: string } | null;
};

export type Comparaison = {
  theme: Theme;
  date: string;
  lignes: LigneComparaison[];
  zones: StatistiquesZone[];
};

/** Les dix-sept États de l'OHADA ; ceux dont aucune règle n'est enregistrée apparaissent « non enregistré ». */
export function paysComparables(): Pays[] {
  return [...PAYS_OHADA];
}

function enVigueur(pays: string, cles: CleParametre[], date: string, source: ReadonlyArray<ParametreDate>): ParametreDate | null {
  for (const cle of cles) {
    const p = source.find((x) => x.pays === pays && x.cle === cle && x.debut <= date && (x.fin === null || x.fin >= date));
    if (p) return p;
  }
  return null;
}

const pourcent = (t: number) => `${(Math.round(t * 1e6) / 1e4).toLocaleString("fr-FR", { maximumFractionDigits: 4 })} %`;

type LigneBrute = Omit<LigneComparaison, "divergence">;

/** Taux des centimes additionnels perçus en sus du principal (Cameroun, Congo, Tchad). */
function tauxCentimes(p: Pays, theme: Theme, valeur: number | null, date: string, source: ReadonlyArray<ParametreDate>): number | null {
  if (valeur === null || !["TVA_NORMAL", "TVA_REDUIT", "IS"].includes(theme.code)) return null;
  const c = enVigueur(p.code, ["CENTIMES_ADDITIONNELS_TAUX"], date, source);
  if (!c || Array.isArray(c.valeur)) return null;
  if (theme.code === "IS" && !/\bIS\b/.test(c.reference)) return null;
  return c.valeur as number;
}

function noteCentimes(valeur: number | null, taux: number | null): string | null {
  if (valeur === null || taux === null) return null;
  return `plus centimes additionnels de ${pourcent(taux)} du principal, soit ${pourcent(Math.round(valeur * (1 + taux) * 1e6) / 1e6)} au total`;
}

function ligneCotisations(p: Pays, theme: Theme, date: string): LigneBrute {
  const moteur = MOTEURS[p.code] ?? MOTEURS_EN_PREPARATION[p.code];
  const base = { pays: { code: p.code, nom: p.nom, zone: p.zone }, note: null, centimes: null };
  if (!moteur) return { ...base, valeur: null, affichage: "non enregistré", reference: null, valide: false };
  try {
    const taux = moteur.cotisationsSociales(date);
    const total = taux.reduce((s, t) => s + (theme.code === "COTISATIONS_SALARIALES" ? t.tauxSalarial : t.tauxPatronal), 0);
    const valeur = Math.round(total * 1e6) / 1e6;
    const detail = taux
      .filter((t) => (theme.code === "COTISATIONS_SALARIALES" ? t.tauxSalarial : t.tauxPatronal) > 0)
      .map((t) => `${t.libelle} ${pourcent(theme.code === "COTISATIONS_SALARIALES" ? t.tauxSalarial : t.tauxPatronal)}`)
      .join(" ; ");
    return { ...base, valeur, affichage: detail ? `${pourcent(valeur)} (${detail})` : pourcent(valeur), reference: "Taux des cotisations du pack pays", valide: false };
  } catch {
    return { ...base, valeur: null, affichage: "non enregistré", reference: null, valide: false };
  }
}

/** Compare un thème entre les pays demandés (tous les pays comparables par défaut). */
export function comparer(
  codeTheme: CodeTheme,
  date: string,
  codesPays?: string[],
  source: ReadonlyArray<ParametreDate> = PARAMETRES_BIBLIOTHEQUE
): Comparaison {
  const theme = themeParCode(codeTheme);
  if (!theme) throw new Error(`Thème inconnu : ${codeTheme}`);
  const tous = paysComparables();
  const choisis = codesPays?.length ? tous.filter((p) => codesPays.includes(p.code)) : tous;

  const brutes = choisis.map((p): LigneBrute => {
    if (!theme.cles) return ligneCotisations(p, theme, date);
    const param = enVigueur(p.code, theme.cles, date, source);
    const base = { pays: { code: p.code, nom: p.nom, zone: p.zone }, note: null, centimes: null };
    if (!param) return { ...base, valeur: null, affichage: "non prévu ou non enregistré", reference: null, valide: false };
    const valeur = Array.isArray(param.valeur)
      ? ((param.valeur as Tranche[]).at(-1)?.valeur ?? null)
      : (param.valeur as number);
    let affichage = valeurAffichee(param, p.monnaie);
    if (theme.mesure === "TAUX_MARGINAL" && valeur !== null) affichage = `dernière tranche ${pourcent(valeur)} · ${affichage}`;
    const centimes = tauxCentimes(p, theme, valeur, date, source);
    return { ...base, valeur, affichage, reference: param.reference, valide: Boolean(param.validePar), note: noteCentimes(valeur, centimes), centimes };
  });

  // Statistiques par zone, calculées sur TOUS les pays de la zone pour rester stables quand on filtre.
  const toutesLignes = codesPays?.length
    ? comparer(codeTheme, date, undefined, source).lignes
    : brutes.map((l) => ({ ...l, divergence: "ABSENT" as Divergence }));
  const zones: StatistiquesZone[] = (["UEMOA", "CEMAC"] as ZoneCode[]).map((zone) => {
    const valeurs = toutesLignes.filter((l) => l.pays.zone === zone && l.valeur !== null).map((l) => l.valeur as number);
    const freq = new Map<number, number>();
    for (const v of valeurs) freq.set(v, (freq.get(v) ?? 0) + 1);
    const maxFreq = Math.max(0, ...freq.values());
    const courantes = [...freq.entries()].filter(([, n]) => n === maxFreq).map(([v]) => v).sort((a, b) => a - b);
    const norme = NORMES_COMMUNAUTAIRES.find((n) => n.zone === zone && n.theme === codeTheme) ?? null;
    return {
      zone,
      nombre: valeurs.length,
      min: valeurs.length ? Math.min(...valeurs) : null,
      max: valeurs.length ? Math.max(...valeurs) : null,
      courantes,
      norme: norme ? { min: norme.min, max: norme.max, reference: norme.reference } : null,
    };
  });

  const lignes = brutes.map((l): LigneComparaison => {
    const z = zones.find((s) => s.zone === l.pays.zone);
    let divergence: Divergence = "ABSENT";
    if (l.valeur !== null && !z) divergence = "HORS_UNION";
    else if (l.valeur !== null && z) {
      if (z.norme && (l.valeur < z.norme.min - 1e-9 || l.valeur > z.norme.max + 1e-9)) divergence = "HORS_NORME";
      else if (z.courantes.length === 0 || z.courantes.some((c) => Math.abs((l.valeur as number) - c) < 1e-9)) divergence = "CONFORME";
      else divergence = l.valeur > Math.max(...z.courantes) ? "AU_DESSUS" : "EN_DESSOUS";
    }
    return { ...l, divergence };
  });

  return { theme, date, lignes, zones };
}
