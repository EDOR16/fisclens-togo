/**
 * Registre des pays et « packs pays » de FiscLens.
 *
 * Quatre couches de règles, de la plus commune à la plus locale :
 *   1. OHADA   : comptabilité (SYSCOHADA révisé, AUDCIF), la même dans les 17 États.
 *   2. Zone    : UEMOA ou CEMAC (directives fiscales, douane, monnaie).
 *   3. Pays    : CGI, LPF, travail, sécurité sociale, formulaires, administration.
 *   4. Secteur : référentiel spécial (assurance CIMA, banque, microfinance).
 *
 * Règle de sécurité : un pays ne reçoit des CALCULS fiscaux que lorsque ses
 * paramètres ont été saisis ET validés par un professionnel du pays. Tant que
 * ce n'est pas le cas, FiscLens ne calcule rien pour lui (comptabilité ou
 * bibliothèque seulement). Aucun taux n'est inventé ici : les pays non validés
 * n'ont aucun paramètre.
 */

export type ZoneCode = "UEMOA" | "CEMAC" | "HORS_ZONE";

/** Ce que FiscLens active pour un pays. */
export type NiveauPack =
  /** Comptabilité + calculs et déclarations fiscales, paramètres validés. */
  | "CALCULS"
  /** Comptabilité SYSCOHADA active ; fiscalité affichée « à vérifier », aucun calcul. */
  | "COMPTABILITE"
  /** Consultation des textes et comparaisons seulement. */
  | "BIBLIOTHEQUE";

export type SecteurReglementaire = "GENERAL" | "ASSURANCE_CIMA" | "BANQUE" | "MICROFINANCE";

export type Zone = {
  code: ZoneCode;
  nom: string;
  monnaie: string | null; // ISO 4217
  /** Référentiel douanier commun, s'il existe. */
  douane: string | null;
};

export type Pays = {
  code: string; // ISO 3166-1 alpha-2
  nom: string;
  zone: ZoneCode;
  monnaie: string; // ISO 4217
  niveau: NiveauPack;
  /** Administration fiscale, renseignée quand le pack pays est préparé. */
  administrationFiscale: string | null;
};

export const ZONES: Record<ZoneCode, Zone> = {
  UEMOA: { code: "UEMOA", nom: "Union économique et monétaire ouest-africaine", monnaie: "XOF", douane: "Code des douanes de l'UEMOA" },
  CEMAC: { code: "CEMAC", nom: "Communauté économique et monétaire de l'Afrique centrale", monnaie: "XAF", douane: "Code des douanes de la CEMAC" },
  HORS_ZONE: { code: "HORS_ZONE", nom: "État OHADA hors UEMOA et CEMAC", monnaie: null, douane: null },
};

/** Les 17 États membres de l'OHADA. */
export const PAYS_OHADA: ReadonlyArray<Pays> = [
  { code: "BJ", nom: "Bénin", zone: "UEMOA", monnaie: "XOF", niveau: "COMPTABILITE", administrationFiscale: "Direction générale des impôts (DGI)" },
  { code: "BF", nom: "Burkina Faso", zone: "UEMOA", monnaie: "XOF", niveau: "COMPTABILITE", administrationFiscale: "Direction générale des Impôts (DGI)" },
  { code: "CI", nom: "Côte d'Ivoire", zone: "UEMOA", monnaie: "XOF", niveau: "COMPTABILITE", administrationFiscale: "Direction générale des Impôts (DGI)" },
  { code: "GW", nom: "Guinée-Bissau", zone: "UEMOA", monnaie: "XOF", niveau: "COMPTABILITE", administrationFiscale: "Direção-Geral das Contribuições e Impostos (DGCI)" },
  { code: "ML", nom: "Mali", zone: "UEMOA", monnaie: "XOF", niveau: "COMPTABILITE", administrationFiscale: "Direction générale des Impôts (DGI)" },
  { code: "NE", nom: "Niger", zone: "UEMOA", monnaie: "XOF", niveau: "COMPTABILITE", administrationFiscale: "Direction générale des Impôts (DGI)" },
  { code: "SN", nom: "Sénégal", zone: "UEMOA", monnaie: "XOF", niveau: "COMPTABILITE", administrationFiscale: "Direction générale des Impôts et des Domaines (DGID)" },
  { code: "TG", nom: "Togo", zone: "UEMOA", monnaie: "XOF", niveau: "CALCULS", administrationFiscale: "Office togolais des recettes (OTR)" },
  { code: "CM", nom: "Cameroun", zone: "CEMAC", monnaie: "XAF", niveau: "COMPTABILITE", administrationFiscale: "Direction générale des Impôts (DGI)" },
  { code: "CF", nom: "Centrafrique", zone: "CEMAC", monnaie: "XAF", niveau: "COMPTABILITE", administrationFiscale: "Direction générale des impôts et des domaines (DGID)" },
  { code: "CG", nom: "Congo", zone: "CEMAC", monnaie: "XAF", niveau: "COMPTABILITE", administrationFiscale: "Direction générale des impôts et des domaines (DGID)" },
  { code: "GA", nom: "Gabon", zone: "CEMAC", monnaie: "XAF", niveau: "COMPTABILITE", administrationFiscale: "Direction générale des Impôts (DGI)" },
  { code: "GQ", nom: "Guinée équatoriale", zone: "CEMAC", monnaie: "XAF", niveau: "COMPTABILITE", administrationFiscale: "Dirección General de Impuestos y Contribuciones (DGIC)" },
  { code: "TD", nom: "Tchad", zone: "CEMAC", monnaie: "XAF", niveau: "COMPTABILITE", administrationFiscale: "Direction générale des impôts (DGI)" },
  { code: "KM", nom: "Comores", zone: "HORS_ZONE", monnaie: "KMF", niveau: "BIBLIOTHEQUE", administrationFiscale: "Administration générale des impôts et des domaines (AGID)" },
  { code: "GN", nom: "Guinée", zone: "HORS_ZONE", monnaie: "GNF", niveau: "BIBLIOTHEQUE", administrationFiscale: "Direction générale des impôts (DGI)" },
  { code: "CD", nom: "République démocratique du Congo", zone: "HORS_ZONE", monnaie: "CDF", niveau: "BIBLIOTHEQUE", administrationFiscale: "Direction générale des impôts (DGI)" },
];

export const PAYS_PAR_DEFAUT = "TG";

export function paysParCode(code: string | null | undefined): Pays | undefined {
  const c = String(code ?? "").trim().toUpperCase();
  return PAYS_OHADA.find((p) => p.code === c);
}

/** Pays du dossier ; un code inconnu ou absent ramène au Togo (dossiers existants). */
export function normaliserPays(code: string | null | undefined): Pays {
  return paysParCode(code) ?? (paysParCode(PAYS_PAR_DEFAUT) as Pays);
}

/** FiscLens peut-il calculer des impôts pour ce pays ? */
export function calculsFiscauxAutorises(code: string | null | undefined): boolean {
  return paysParCode(code)?.niveau === "CALCULS";
}

/**
 * Les règles fiscales du pays sont-elles enregistrées et consultables ?
 * Vrai dès que le pack est préparé (niveau COMPTABILITE ou CALCULS) : on affiche
 * alors les taux, barèmes et références, sans rien calculer.
 */
export function reglesFiscalesConsultables(code: string | null | undefined): boolean {
  const niveau = paysParCode(code)?.niveau;
  return niveau === "CALCULS" || niveau === "COMPTABILITE";
}

/**
 * Pays proposés à la création d'un dossier : ceux où la comptabilité est active.
 * UEMOA et CEMAC sont en francs CFA sans décimales, comme le reste de FiscLens ;
 * Comores, Guinée et RDC attendent la gestion de leur monnaie (niveau BIBLIOTHEQUE).
 */
export function paysSelectionnables(): Pays[] {
  return PAYS_OHADA.filter((p) => p.niveau !== "BIBLIOTHEQUE").sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

/** Ce que FiscLens propose pour ce pays, en une ligne lisible dans les listes. */
export function libelleNiveauPack(p: Pays): string {
  switch (p.niveau) {
    case "CALCULS":
      return "Comptabilité et fiscalité";
    case "COMPTABILITE":
      return "Comptabilité SYSCOHADA · règles fiscales en validation";
    default:
      return "Consultation des textes";
  }
}

export const CODES_PAYS_SELECTIONNABLES = PAYS_OHADA.filter((p) => p.niveau !== "BIBLIOTHEQUE").map((p) => p.code) as [string, ...string[]];

export const SECTEURS_REGLEMENTAIRES: ReadonlyArray<{ code: SecteurReglementaire; libelle: string; disponible: boolean }> = [
  { code: "GENERAL", libelle: "Entreprise ou association (SYSCOHADA)", disponible: true },
  { code: "ASSURANCE_CIMA", libelle: "Assurance (Code CIMA)", disponible: false },
  { code: "BANQUE", libelle: "Banque (plan comptable bancaire)", disponible: false },
  { code: "MICROFINANCE", libelle: "Microfinance (SFD)", disponible: false },
];

/** La comptabilité SYSCOHADA est active dès le niveau COMPTABILITE. */
export function comptabiliteActive(code: string | null | undefined): boolean {
  const n = paysParCode(code)?.niveau;
  return n === "CALCULS" || n === "COMPTABILITE";
}
