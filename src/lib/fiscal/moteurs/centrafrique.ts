/**
 * Moteur fiscal de la Centrafrique : EN PRÉPARATION.
 *
 * Écrit d'après le CGI 2017 mis à jour en 2023 (DGID), la LF 2024 (TVA) et les taux
 * de cotisation publiés par la CNSS (cnssrca.org). Les LF 2025, rectificative 2025 et
 * 2026 n'en changent aucun taux. Ses paramètres ne sont pas validés : il n'est pas dans
 * MOTEURS et aucune route ne l'appelle.
 *
 * Non traités : IS de 20 % et minimum de 0,3 % des activités agricoles ; plancher du
 * SMIG pour la base de l'IRPP (art. 36) ; déduction des allocations familiales (art. 39) ;
 * plafond éventuel des cotisations CNSS (aucun n'a été trouvé) ; réductions de la CDS
 * (art. 244).
 */

import { ParametreIndisponible, appliquerBaremeProgressif, type LecteurParametres } from "@/lib/pays/parametres";
import type { EntreePaie, LigneCotisation, LigneImpotSalaire, MoteurFiscal, TauxCotisation } from "../moteur";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const pct = (x: number) => Math.round(x * 100 * 1e6) / 1e6;
const auMillierInferieur = (x: number) => Math.floor((x + 1e-6) / 1000) * 1000; // 1e-6 : absorbe les erreurs des flottants (1 455 000 × 0,7 = 1 018 499,999…)

export function creerMoteurCentrafrique(lire: LecteurParametres): MoteurFiscal {
  const n = lire.nombre;

  function cotisations(date: string): TauxCotisation[] {
    return [
      { code: "CNSS_PENSION", libelle: "Pensions de vieillesse", organisme: "CNSS", tauxSalarial: n("CNSS_PENSION_SALARIALE", date), tauxPatronal: n("CNSS_PENSION_PATRONALE", date), principale: true },
      { code: "CNSS_PF", libelle: "Prestations familiales et maternité", organisme: "CNSS", tauxSalarial: 0, tauxPatronal: n("CNSS_PRESTATIONS_FAMILIALES", date), principale: false },
      { code: "CNSS_RP", libelle: "Risques professionnels", organisme: "CNSS", tauxSalarial: 0, tauxPatronal: n("CNSS_RISQUES_PROFESSIONNELS", date), principale: false },
    ];
  }

  return {
    pays: lire.pays,
    administrationFiscale: { nom: "Direction générale des impôts et des domaines", sigle: "DGID" },
    impots: [
      { code: "TVA", libelle: "Taxe sur la valeur ajoutée", reference: "CGI RCA art. 257 (LF 2024)" },
      { code: "IS", libelle: "Impôt sur les sociétés", reference: "CGI RCA art. 133, 133 bis, 140" },
      { code: "IRPP", libelle: "Impôt sur le revenu des personnes physiques (salaires)", reference: "CGI RCA art. 36 à 39, 80, 86, 110" },
      { code: "CDS", libelle: "Contribution de développement social", reference: "CGI RCA art. 237 à 245" },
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
      return { synthese, detail: { ...synthese, tauxReduit: pct(tauxReduit) } };
    },

    impotSocietes(e) {
      const date = e.dateEffet ?? aujourdhui();
      const resultatComptable = e.totalProduits - e.totalCharges;
      const resultatFiscal = Math.max(0, resultatComptable + (e.reintegrationsFiscales ?? 0) - (e.deductionsFiscales ?? 0));
      const tauxIs = n("IS_TAUX", date);
      const isTheorique = Math.round(resultatFiscal * tauxIs);
      // Art. 133 bis : 1,85 % du chiffre d'affaires et des produits, arrondis au millier, 1 850 000 au moins.
      const baseMinimum = auMillierInferieur(Math.max(0, e.totalProduits));
      const minimum = Math.max(Math.round(baseMinimum * n("IMPOT_MINIMUM_TAUX", date)), n("IMPOT_MINIMUM_PLANCHER", date));
      const impotExigible = Math.max(isTheorique, minimum);
      const nombreAcomptes = n("IMPOT_MINIMUM_NOMBRE_ACOMPTES", date);
      const impotRetenu: "IS" | "MINIMUM" = isTheorique > minimum ? "IS" : "MINIMUM";
      return {
        synthese: {
          resultatComptable,
          resultatFiscal,
          tauxIs: pct(tauxIs),
          isTheorique,
          minimum: { code: "MIS", libelle: "Minimum d'impôt sur les sociétés", montant: minimum },
          impotRetenu,
          impotExigible,
          acomptes: Array.from({ length: nombreAcomptes }, () => Math.round(impotExigible / nombreAcomptes)),
          accessoires: [],
        },
        detail: { baseMinimum, acomptes: "art. 140 : trois tiers de l'impôt de l'année précédente (15 février, 15 juin, 15 octobre), estimés ici sur l'impôt de l'année" },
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

      // Art. 38, 39, 80 et 86 : rémunération moins les cotisations sociales, moins 30 % ;
      // annualisée, fraction inférieure à 1 000 négligée ; barème annuel sans quotient familial.
      const revenuAnnuel = auMillierInferieur(Math.max(0, (remuneration - totalRetenueSalariale) * (1 - n("IRPP_ABATTEMENT_FRAIS_PRO", date)) * 12));
      const impotAnnuel = appliquerBaremeProgressif(lire.bareme("IRPP_BAREME_ANNUEL", date), revenuAnnuel);
      const irpp = Math.round(impotAnnuel / 12);

      const impots: LigneImpotSalaire[] = [{ code: "IRPP", libelle: "IRPP sur salaires", base: Math.round(revenuAnnuel / 12), montant: irpp }];
      const employeur: LigneImpotSalaire[] = e.exonereTaxePatronale
        ? []
        : [{ code: "CDS", libelle: "Contribution de développement social", base: remuneration, montant: Math.round(remuneration * n("CONTRIBUTION_DEVELOPPEMENT_SOCIAL_TAUX", date)) }];
      const totalImpotsEmployeur = employeur.reduce((s, l) => s + l.montant, 0);

      const synthese = {
        salaireBrut: e.salaireBrut,
        cotisations: cotisationsLignes,
        impots,
        totalRetenueSalariale,
        totalImpotsSalarie: irpp,
        totalChargePatronale,
        impotsEmployeur: employeur,
        totalImpotsEmployeur,
        coutTotalEmployeur: remuneration + totalChargePatronale + totalImpotsEmployeur,
        netAPayer: e.salaireBrut - totalRetenueSalariale - irpp,
      };
      return { synthese, detail: { remuneration, revenuAnnuel, impotAnnuel } };
    },

    cotisationsSociales(dateEffet) {
      return cotisations(dateEffet ?? aujourdhui());
    },
  };
}
