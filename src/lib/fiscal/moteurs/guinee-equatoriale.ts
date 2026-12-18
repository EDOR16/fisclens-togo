/**
 * Moteur fiscal de la Guinée équatoriale : EN PRÉPARATION.
 *
 * Écrit d'après la Ley n° 1/2024, de 19 de noviembre, General Tributaria (en vigueur
 * depuis décembre 2024, elle abroge la loi 4/2004) et les formulaires officiels du
 * ministère des Finances. Les taux INSESO et du Fondo de Protección al Trabajador
 * viennent d'une source secondaire (PwC). Ses paramètres ne sont pas validés : il n'est
 * pas dans MOTEURS et aucune route ne l'appelle.
 *
 * Non traités : dispense de Cuota Mínima Fiscal des sociétés nouvelles (art. 75-4) ;
 * bonifications de l'art. 77 (coopératives, agriculture, entreprises nouvelles) ;
 * retenue de 15 % des non-résidents (art. 130-3) ; rémunérations exceptionnelles
 * (art. 131) ; plafond éventuel de l'INSESO ; régime REAM.
 */

import { ParametreIndisponible, appliquerBaremeProgressif, type LecteurParametres } from "@/lib/pays/parametres";
import type { EntreePaie, LigneCotisation, LigneImpotSalaire, MoteurFiscal, TauxCotisation } from "../moteur";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const pct = (x: number) => Math.round(x * 100 * 1e6) / 1e6;
// 1e-6 : absorbe les erreurs des flottants (1 455 000 × 0,7 = 1 018 499,999…)
const auMillierInferieur = (x: number) => Math.floor((x + 1e-6) / 1000) * 1000;

export function creerMoteurGuineeEquatoriale(lire: LecteurParametres): MoteurFiscal {
  const n = lire.nombre;

  function cotisations(date: string): TauxCotisation[] {
    return [
      { code: "INSESO", libelle: "Sécurité sociale (INSESO)", organisme: "INSESO", tauxSalarial: n("CNSS_SALARIALE", date), tauxPatronal: n("CNSS_PATRONALE", date), principale: true },
      { code: "FPT", libelle: "Fondo de Protección al Trabajador", organisme: "FPT", tauxSalarial: n("FONDS_PROTECTION_TRAVAILLEUR_SALARIAL", date), tauxPatronal: n("FONDS_PROTECTION_TRAVAILLEUR_PATRONAL", date), principale: false },
    ];
  }

  return {
    pays: lire.pays,
    administrationFiscale: { nom: "Dirección General de Impuestos y Contribuciones", sigle: "DGIC" },
    impots: [
      { code: "IVA", libelle: "Impuesto sobre el Valor Añadido (TVA)", reference: "Ley 1/2024 art. 134 à 163" },
      { code: "IS", libelle: "Impuesto sobre Sociedades", reference: "Ley 1/2024 art. 75 et 80" },
      { code: "ISS", libelle: "Impuesto sobre Sueldos y Salarios", reference: "Ley 1/2024 art. 122 à 133" },
    ],

    tva(e) {
      const date = e.dateEffet ?? aujourdhui();
      const tauxNormal = n("TVA_TAUX_NORMAL", date);
      const tauxReduit = n("TVA_TAUX_REDUIT", date);
      // Art. 154 : TVA arrondie au franc.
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
      return { synthese, detail: { ...synthese, tauxReduit: pct(tauxReduit) } };
    },

    impotSocietes(e) {
      const date = e.dateEffet ?? aujourdhui();
      const resultatComptable = e.totalProduits - e.totalCharges;
      const resultatFiscal = Math.max(0, resultatComptable + (e.reintegrationsFiscales ?? 0) - (e.deductionsFiscales ?? 0));
      const tauxIs = n("IS_TAUX", date);
      // Art. 75-1 : la fraction du bénéfice inférieure à 1 000 est négligée.
      const isTheorique = Math.round(auMillierInferieur(resultatFiscal) * tauxIs);
      // Art. 75-3 : Cuota Mínima Fiscal de 1,5 % du volume des recettes, sans plancher.
      const minimum = Math.round(Math.max(0, e.totalProduits) * n("IMPOT_MINIMUM_TAUX", date));
      const impotExigible = Math.max(isTheorique, minimum);
      const nombreAcomptes = n("IMPOT_MINIMUM_NOMBRE_ACOMPTES", date);
      const impotRetenu: "IS" | "MINIMUM" = isTheorique > minimum ? "IS" : "MINIMUM";
      return {
        synthese: {
          resultatComptable,
          resultatFiscal,
          tauxIs: pct(tauxIs),
          isTheorique,
          minimum: { code: "CMF", libelle: "Cuota Mínima Fiscal", montant: minimum },
          impotRetenu,
          impotExigible,
          // Art. 80-2 : la Cuota Mínima Fiscal est versée en deux fois ; le solde de l'IS suit la DEF.
          acomptes: Array.from({ length: nombreAcomptes }, () => Math.round(minimum / nombreAcomptes)),
          accessoires: [],
        },
        detail: { acomptes: "art. 80-2 : 1,5 % des recettes du premier semestre (15 juillet) et du second (15 janvier), estimés ici à parts égales" },
      };
    },

    paie(e: EntreePaie) {
      const date = e.dateEffet ?? aujourdhui();
      const remuneration = e.salaireBrut + (e.avantagesEnNature ?? 0);
      if (!(remuneration >= 0)) throw new ParametreIndisponible("Rémunération invalide");
      const cotisationsLignes: LigneCotisation[] = cotisations(date).map(({ principale: _p, ...t }) => ({
        ...t,
        montantSalarial: Math.round(remuneration * t.tauxSalarial),
        montantPatronal: Math.round(remuneration * t.tauxPatronal),
      }));
      const totalRetenueSalariale = cotisationsLignes.reduce((s, l) => s + l.montantSalarial, 0);
      const totalChargePatronale = cotisationsLignes.reduce((s, l) => s + l.montantPatronal, 0);

      // Art. 128 à 130 : rémunération moins les cotisations salariales INSESO et FPT,
      // annualisée ; barème annuel, sans abattement forfaitaire ni quotient familial.
      const revenuAnnuel = Math.max(0, (remuneration - totalRetenueSalariale) * 12);
      const impotAnnuel = appliquerBaremeProgressif(lire.bareme("IRPP_BAREME_ANNUEL", date), revenuAnnuel);
      const iss = Math.round(impotAnnuel / 12);

      const impots: LigneImpotSalaire[] = [{ code: "ISS", libelle: "Impuesto sobre Sueldos y Salarios", base: Math.round(revenuAnnuel / 12), montant: iss }];
      const synthese = {
        salaireBrut: e.salaireBrut,
        cotisations: cotisationsLignes,
        impots,
        totalRetenueSalariale,
        totalImpotsSalarie: iss,
        totalChargePatronale,
        impotsEmployeur: [] as LigneImpotSalaire[],
        totalImpotsEmployeur: 0,
        coutTotalEmployeur: remuneration + totalChargePatronale,
        netAPayer: e.salaireBrut - totalRetenueSalariale - iss,
      };
      return { synthese, detail: { remuneration, revenuAnnuel, impotAnnuel } };
    },

    cotisationsSociales(dateEffet) {
      return cotisations(dateEffet ?? aujourdhui());
    },
  };
}
