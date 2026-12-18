/**
 * Moteur fiscal du Congo : EN PRÉPARATION.
 *
 * Écrit d'après la loi n° 42-2025 du 31/12/2025 portant loi de finances 2026, qui
 * transpose la directive CEMAC n° 0119/25 (IS, impôt sur les traitements et salaires),
 * et le CGI tome 1 (TVA). Le taux de la taxe unique sur les salaires vient de PwC et
 * les cotisations du CLEISS 2023 : aucun texte officiel n'en a été lu. Ses paramètres
 * ne sont pas validés : il n'est pas dans MOTEURS et aucune route ne l'appelle.
 *
 * Non traités : taux réduit de TVA (sa valeur n'a pas été trouvée), IS de 33 % des
 * personnes morales étrangères et des hydrocarbures, IS à 25 % de la microfinance,
 * avantages en nature (art. 115), quotients particuliers (art. 116 C), contribution de
 * solidarité pour l'assurance maladie universelle.
 */

import { ParametreIndisponible, appliquerBaremeProgressif, type LecteurParametres } from "@/lib/pays/parametres";
import type { EntreePaie, LigneCotisation, LigneImpotSalaire, MoteurFiscal, TauxCotisation } from "../moteur";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const pct = (x: number) => Math.round(x * 100 * 1e6) / 1e6;
const auMillierInferieur = (x: number) => Math.floor((x + 1e-6) / 1000) * 1000; // 1e-6 : absorbe les erreurs des flottants (1 455 000 × 0,7 = 1 018 499,999…)

export function creerMoteurCongo(lire: LecteurParametres): MoteurFiscal {
  const n = lire.nombre;

  function cotisations(date: string): TauxCotisation[] {
    return [
      { code: "CNSS_PENSION", libelle: "Assurance pensions", organisme: "CNSS", tauxSalarial: n("CNSS_PENSION_SALARIALE", date), tauxPatronal: n("CNSS_PENSION_PATRONALE", date), principale: true },
      { code: "CNSS_PF", libelle: "Prestations familiales", organisme: "CNSS", tauxSalarial: 0, tauxPatronal: n("CNSS_PRESTATIONS_FAMILIALES", date), principale: false },
      { code: "CNSS_AT", libelle: "Accidents du travail", organisme: "CNSS", tauxSalarial: 0, tauxPatronal: n("CNSS_ACCIDENT_TRAVAIL", date), principale: false },
      { code: "CAMU", libelle: "Soins de santé (assurance maladie universelle)", organisme: "CAMU", tauxSalarial: n("CAMU_SALARIALE", date), tauxPatronal: n("CAMU_PATRONALE", date), principale: false },
    ];
  }

  function plafond(code: string, date: string): number {
    if (code === "CNSS_PENSION") return n("CNSS_PLAFOND", date);
    if (code === "CAMU") return n("CAMU_PLAFOND", date);
    return n("CNSS_PF_AT_PLAFOND", date);
  }

  /** Art. 116 B : 1 part (2 si marié), une demi-part par enfant, la première entière pour un parent seul ; 6,5 au plus. */
  function nombreDeParts(e: EntreePaie, date: string): number {
    if (e.nombreParts !== undefined) {
      if (!(e.nombreParts >= 1)) throw new ParametreIndisponible("Nombre de parts invalide");
      return e.nombreParts;
    }
    const enfants = e.nombreChargesFamille ?? 0;
    if (!(enfants >= 0 && Number.isInteger(enfants))) throw new ParametreIndisponible("Nombre d'enfants à charge invalide");
    const parts = e.marie ? 2 + enfants / 2 : enfants === 0 ? 1 : 1.5 + enfants / 2;
    return Math.min(parts, n("IR_PARTS_MAX", date));
  }

  return {
    pays: lire.pays,
    administrationFiscale: { nom: "Direction générale des impôts et des domaines", sigle: "DGID" },
    impots: [
      { code: "TVA", libelle: "Taxe sur la valeur ajoutée et centimes additionnels", reference: "CGI Congo tome 1 art. 17 ; LF 2026" },
      { code: "IS", libelle: "Impôt sur les sociétés", reference: "CGI Congo art. 86 A à 86 G (LF 2026)" },
      { code: "ITS", libelle: "Impôt sur les traitements et salaires", reference: "CGI Congo art. 114 à 116 I (LF 2026)" },
      { code: "TUS", libelle: "Taxe unique sur les salaires", reference: "LF 2026, répartition ; taux à confirmer" },
    ],

    tva(e) {
      const date = e.dateEffet ?? aujourdhui();
      if ((e.ventesTauxReduitHt ?? 0) > 0) throw new ParametreIndisponible("Taux réduit de TVA du Congo non renseigné");
      // TVA de 18 % majorée de 5 % de centimes additionnels : 18,9 % au total.
      const tauxNormal = n("TVA_TAUX_NORMAL", date) * (1 + n("CENTIMES_ADDITIONNELS_TAUX", date));
      const tvaCollectee = Math.round(e.ventesTaxablesHt * tauxNormal);
      const tvaDeductibleTotale = Math.round(e.tvaDeductibleImmobilisations) + Math.round(e.tvaDeductibleBiensServices);
      const prorataApplique = e.prorataDeductionPct ?? 100;
      const tvaDeductibleApresProrata = Math.round((tvaDeductibleTotale * prorataApplique) / 100);
      const creditReportePrecedent = e.creditReportePrecedent ?? 0;
      const deductions = tvaDeductibleApresProrata + creditReportePrecedent;
      const synthese = {
        tauxNormal: pct(tauxNormal),
        tvaCollectee,
        tvaDeductibleTotale,
        prorataApplique,
        tvaDeductibleApresProrata,
        creditReportePrecedent,
        retenuesImputables: 0,
        tvaNetteDue: Math.max(0, tvaCollectee - deductions),
        creditReportable: Math.max(0, deductions - tvaCollectee),
      };
      return { synthese, detail: { ...synthese, tauxTva: pct(n("TVA_TAUX_NORMAL", date)), centimesAdditionnels: pct(n("CENTIMES_ADDITIONNELS_TAUX", date)) } };
    },

    impotSocietes(e) {
      const date = e.dateEffet ?? aujourdhui();
      const resultatComptable = e.totalProduits - e.totalCharges;
      const resultatFiscal = Math.max(0, resultatComptable + (e.reintegrationsFiscales ?? 0) - (e.deductionsFiscales ?? 0));
      const baseImposable = auMillierInferieur(resultatFiscal);
      const tauxIs = n(e.activite === "ENSEIGNEMENT_PRIVE" ? "IS_TAUX_REDUIT" : "IS_TAUX", date);
      const isTheorique = Math.round(baseImposable * tauxIs);
      // Art. 86 C : 1 % des produits (exploitation, financiers, HAO), payé en quatre acomptes dans l'année.
      const minimum = Math.round(Math.max(0, e.totalProduits) * n("IMPOT_MINIMUM_TAUX", date));
      const nombreAcomptes = n("IMPOT_MINIMUM_NOMBRE_ACOMPTES", date);
      const acompte = Math.round(minimum / nombreAcomptes);
      const impotRetenu: "IS" | "MINIMUM" = isTheorique >= minimum ? "IS" : "MINIMUM";
      return {
        synthese: {
          resultatComptable,
          resultatFiscal,
          tauxIs: pct(tauxIs),
          isTheorique,
          minimum: { code: "MP", libelle: "Minimum de perception", montant: minimum },
          impotRetenu,
          impotExigible: Math.max(isTheorique, minimum),
          acomptes: Array.from({ length: nombreAcomptes }, () => acompte),
          accessoires: [],
        },
        detail: { baseImposable, acomptes: "minimum de perception payé les 15 mars, 15 juin, 15 septembre et 15 décembre" },
      };
    },

    paie(e) {
      const date = e.dateEffet ?? aujourdhui();
      const remuneration = e.salaireBrut + (e.avantagesEnNature ?? 0);
      if (!(remuneration >= 0)) throw new ParametreIndisponible("Rémunération invalide");
      const parts = nombreDeParts(e, date);
      const cotisationsLignes: LigneCotisation[] = cotisations(date).map(({ principale: _p, ...t }) => {
        const assiette = Math.min(remuneration, plafond(t.code, date));
        return { ...t, montantSalarial: Math.round(assiette * t.tauxSalarial), montantPatronal: Math.round(assiette * t.tauxPatronal) };
      });
      const totalRetenueSalariale = cotisationsLignes.reduce((s, l) => s + l.montantSalarial, 0);
      const totalChargePatronale = cotisationsLignes.reduce((s, l) => s + l.montantPatronal, 0);
      const retraite = cotisationsLignes.find((l) => l.code === "CNSS_PENSION")?.montantSalarial ?? 0;

      // Art. 116 à 116 G : brut moins la retraite salariale, moins 20 % ; annualisé, arrondi au millier, quotient familial.
      const revenuAnnuel = auMillierInferieur(Math.max(0, (remuneration - retraite) * (1 - n("ITS_ABATTEMENT_FRAIS_PRO", date)) * 12));
      let impotAnnuel: number;
      if (e.salaireBrut < n("SMIG_MENSUEL", date)) {
        impotAnnuel = n("ITS_IMPOT_MINIMUM_ANNUEL", date);
      } else {
        const quotient = revenuAnnuel / parts;
        const parPart = quotient > 0 ? n("ITS_FORFAIT_PREMIERE_TRANCHE", date) + appliquerBaremeProgressif(lire.bareme("ITS_BAREME_ANNUEL", date), quotient) : 0;
        impotAnnuel = parPart * parts;
      }
      const its = Math.round(impotAnnuel / 12);

      const impots: LigneImpotSalaire[] = [{ code: "ITS", libelle: "Impôt sur les traitements et salaires", base: Math.round(revenuAnnuel / 12), montant: its }];
      const employeur: LigneImpotSalaire[] = e.exonereTaxePatronale
        ? []
        : [{ code: "TUS", libelle: "Taxe unique sur les salaires", base: remuneration, montant: Math.round(remuneration * n("TUS_TAUX", date)) }];
      const totalImpotsEmployeur = employeur.reduce((s, l) => s + l.montant, 0);

      const synthese = {
        salaireBrut: e.salaireBrut,
        cotisations: cotisationsLignes,
        impots,
        totalRetenueSalariale,
        totalImpotsSalarie: its,
        totalChargePatronale,
        impotsEmployeur: employeur,
        totalImpotsEmployeur,
        coutTotalEmployeur: remuneration + totalChargePatronale + totalImpotsEmployeur,
        netAPayer: e.salaireBrut - totalRetenueSalariale - its,
      };
      return { synthese, detail: { remuneration, parts, revenuAnnuel, impotAnnuel } };
    },

    cotisationsSociales(dateEffet) {
      return cotisations(dateEffet ?? aujourdhui());
    },
  };
}
