/**
 * Moteur fiscal du Niger : EN PRÉPARATION.
 *
 * Écrit d'après le CGI 2026 publié par la DGI (impots.ne), à jour de l'ordonnance
 * n° 2025-44 portant loi de finances pour 2026, et le tableau des cotisations du
 * CLEISS au 01/01/2024. Ses paramètres ne sont pas validés : il n'est pas dans
 * MOTEURS et aucune route ne l'appelle.
 *
 * Non traités : TVA à 5 %, minimum calculé sur la marge brute (3 % et 8 %),
 * abattement de 17 % des expatriés, primes d'assurance, forfaits d'avantages en
 * nature, déductions de la base de la taxe d'apprentissage, centres de gestion agréés.
 */

import { ParametreIndisponible, appliquerBaremeProgressif, valeurTranche, type LecteurParametres } from "@/lib/pays/parametres";
import type { LigneCotisation, LigneImpotSalaire, MoteurFiscal, TauxCotisation } from "../moteur";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const pct = (x: number) => Math.round(x * 100 * 1e6) / 1e6;
const auMillierInferieur = (x: number) => Math.floor((x + 1e-6) / 1000) * 1000; // 1e-6 : absorbe les erreurs des flottants (1 455 000 × 0,7 = 1 018 499,999…)

export function creerMoteurNiger(lire: LecteurParametres): MoteurFiscal {
  const n = lire.nombre;

  function cotisations(date: string): TauxCotisation[] {
    return [
      { code: "CNSS_PENSION", libelle: "Vieillesse, invalidité, survivants", organisme: "CNSS", tauxSalarial: n("CNSS_PENSION_SALARIALE", date), tauxPatronal: n("CNSS_PENSION_PATRONALE", date), principale: true },
      { code: "CNSS_PF", libelle: "Prestations familiales et maternité", organisme: "CNSS", tauxSalarial: 0, tauxPatronal: n("CNSS_PRESTATIONS_FAMILIALES", date), principale: false },
      { code: "CNSS_AT", libelle: "Accidents du travail et maladies professionnelles", organisme: "CNSS", tauxSalarial: 0, tauxPatronal: n("CNSS_RISQUES_PROFESSIONNELS", date), principale: false },
      { code: "ANPE", libelle: "Agence nationale pour la promotion de l'emploi", organisme: "ANPE", tauxSalarial: 0, tauxPatronal: n("ANPE_TAUX", date), principale: false },
    ];
  }

  return {
    pays: lire.pays,
    administrationFiscale: { nom: "Direction générale des Impôts", sigle: "DGI" },
    impots: [
      { code: "TVA", libelle: "Taxe sur la valeur ajoutée", reference: "CGI Niger art. 336" },
      { code: "IS", libelle: "Impôt sur les sociétés", reference: "CGI Niger art. 58" },
      { code: "IMF", libelle: "Impôt minimum forfaitaire", reference: "CGI Niger art. 59 à 63" },
      { code: "ITS", libelle: "Impôt sur les traitements et salaires", reference: "CGI Niger art. 136 à 150" },
      { code: "TA", libelle: "Taxe d'apprentissage", reference: "CGI Niger art. 238 à 242" },
    ],

    tva(e) {
      const date = e.dateEffet ?? aujourdhui();
      const tauxNormal = n("TVA_TAUX_NORMAL", date);
      const tauxReduit = n("TVA_TAUX_REDUIT", date);
      const tvaCollectee = Math.round(e.ventesTaxablesHt * tauxNormal) + Math.round((e.ventesTauxReduitHt ?? 0) * tauxReduit);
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
      return { synthese, detail: { ...synthese, tauxReduit: pct(tauxReduit), ventesTaxablesHt: e.ventesTaxablesHt, ventesTauxReduitHt: e.ventesTauxReduitHt ?? 0 } };
    },

    impotSocietes(e) {
      const date = e.dateEffet ?? aujourdhui();
      const resultatComptable = e.totalProduits - e.totalCharges;
      const resultatFiscal = Math.max(0, resultatComptable + (e.reintegrationsFiscales ?? 0) - (e.deductionsFiscales ?? 0));
      // Art. 58 : base arrondie au millier inférieur ; 26 % pour l'industrie manufacturière et l'enseignement.
      const baseImposable = auMillierInferieur(resultatFiscal);
      const tauxReduit = e.activite === "INDUSTRIE" || e.activite === "ENSEIGNEMENT_PRIVE";
      const tauxIs = tauxReduit ? n("IS_TAUX_REDUIT", date) : n("IS_TAUX", date);
      const isTheorique = Math.round(baseImposable * tauxIs);
      // Art. 60 à 62 : enseignement exonéré ; 0,75 % pour l'industrie, 1,75 % pour les autres activités.
      const tauxImf =
        e.activite === "ENSEIGNEMENT_PRIVE" ? 0 : e.activite === "INDUSTRIE" ? n("IMPOT_MINIMUM_TAUX_INDUSTRIE", date) : n("IMPOT_MINIMUM_TAUX", date);
      const imf = Math.round(Math.max(0, e.chiffreAffairesHt) * tauxImf);
      const impotRetenu: "IS" | "MINIMUM" = isTheorique >= imf ? "IS" : "MINIMUM";
      const impotExigible = Math.max(isTheorique, imf);
      // Art. 67 : trois acomptes l'exercice suivant, chacun de 20 % de cet impôt (avant le 1er juillet, 1er septembre, 1er novembre).
      const acompte = Math.round((impotExigible * n("IS_ACOMPTES_TAUX", date)) / 3);
      return {
        synthese: {
          resultatComptable,
          resultatFiscal,
          tauxIs: pct(tauxIs),
          isTheorique,
          minimum: { code: "IMF", libelle: "Impôt minimum forfaitaire", montant: imf },
          impotRetenu,
          impotExigible,
          acomptes: [acompte, acompte, acompte],
          accessoires: [],
        },
        detail: { baseImposable, tauxImf: pct(tauxImf), acomptes: "acomptes de l'exercice suivant" },
      };
    },

    paie(e) {
      const date = e.dateEffet ?? aujourdhui();
      const charges = e.nombreChargesFamille ?? 0;
      if (!(charges >= 0 && Number.isInteger(charges))) throw new ParametreIndisponible("Nombre de charges de famille invalide");
      const remunerationPrincipale = e.salaireBase ?? e.salaireBrut;
      if (!(remunerationPrincipale >= 0 && remunerationPrincipale <= e.salaireBrut)) {
        throw new ParametreIndisponible("Niger : le salaire de base doit être compris dans le salaire brut");
      }

      const remuneration = e.salaireBrut + (e.avantagesEnNature ?? 0);
      const assiette = Math.min(remuneration, n("CNSS_PLAFOND", date));
      const cotisationsLignes: LigneCotisation[] = cotisations(date).map(({ principale: _p, ...t }) => ({
        ...t,
        montantSalarial: Math.round(assiette * t.tauxSalarial),
        montantPatronal: Math.round(assiette * t.tauxPatronal),
      }));
      const totalRetenueSalariale = cotisationsLignes.reduce((s, l) => s + l.montantSalarial, 0);
      const totalChargePatronale = cotisationsLignes.reduce((s, l) => s + l.montantPatronal, 0);

      // ITS (art. 143 à 150) : déductions dans l'ordre, puis abattement pour charges de famille, base arrondie au millier.
      const retraiteDeductible = Math.min(totalRetenueSalariale, remunerationPrincipale * n("ITS_RETRAITE_DEDUCTIBLE_MAX", date));
      const apresRetraite = remuneration - retraiteDeductible;
      const apresFraisPro = apresRetraite * (1 - n("ITS_ABATTEMENT_FRAIS_PRO", date));
      const tauxFamille = charges === 0 ? 0 : valeurTranche(lire.bareme("ITS_ABATTEMENT_FAMILLE", date), charges);
      const revenuImposable = Math.max(0, auMillierInferieur(apresFraisPro * (1 - tauxFamille)));
      const its = Math.round(appliquerBaremeProgressif(lire.bareme("ITS_BAREME_MENSUEL", date), revenuImposable));

      const impots: LigneImpotSalaire[] = [{ code: "ITS", libelle: "Impôt sur les traitements et salaires", base: revenuImposable, montant: its }];
      // Art. 240 : enseignement et santé exonérés, ainsi que la première année d'un salarié nigérien (exonereTaxePatronale).
      const employeur: LigneImpotSalaire[] =
        e.exonereTaxePatronale || e.activite === "ENSEIGNEMENT_PRIVE"
          ? []
          : [{ code: "TA", libelle: "Taxe d'apprentissage", base: remuneration, montant: Math.round(remuneration * n("TAXE_APPRENTISSAGE_TAUX", date)) }];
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
      return { synthese, detail: { remuneration, assiette, retraiteDeductible, apresFraisPro, tauxFamille, revenuImposable } };
    },

    cotisationsSociales(dateEffet) {
      return cotisations(dateEffet ?? aujourdhui());
    },
  };
}
