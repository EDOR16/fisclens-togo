/**
 * Moteur fiscal de la Guinée-Bissau : EN PRÉPARATION.
 *
 * Écrit d'après les codes publiés par la DGCI sur kontaktu.mef.gw : Código da
 * Contribuição Industrial (à jour de la Lei nº 1/2022), Código do Imposto Profissional
 * (barème de la Lei nº 1/2021), Código do IVA (Lei nº 4/2022) et les instructions de la
 * DECIRF. La part patronale de l'INSS vient de l'OIT et du FMI. Ses paramètres ne sont
 * pas validés : il n'est pas dans MOTEURS et aucune route ne l'appelle.
 *
 * Non traités : impôt de démocratie (montants introuvables), droit de timbre de 0,3 %
 * sur les reçus de salaires, assurance accidents du travail, pagamento especial por
 * conta (art. 51-A), imposition autonome des dépenses non justifiées (30 %), ACI.
 */

import { ParametreIndisponible, valeurTranche, type LecteurParametres } from "@/lib/pays/parametres";
import type { LigneCotisation, LigneImpotSalaire, MoteurFiscal, TauxCotisation } from "../moteur";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const pct = (x: number) => Math.round(x * 100 * 1e6) / 1e6;

export function creerMoteurGuineeBissau(lire: LecteurParametres): MoteurFiscal {
  const n = lire.nombre;

  function cotisations(date: string): TauxCotisation[] {
    return [
      { code: "INSS", libelle: "Sécurité sociale", organisme: "INSS", tauxSalarial: n("INSS_SALARIALE", date), tauxPatronal: n("INSS_PATRONALE", date), principale: true },
    ];
  }

  return {
    pays: lire.pays,
    administrationFiscale: { nom: "Direção-Geral das Contribuições e Impostos", sigle: "DGCI" },
    impots: [
      { code: "IVA", libelle: "Imposto sobre o Valor Acrescentado (TVA)", reference: "Lei nº 4/2022 art. 18" },
      { code: "CI", libelle: "Contribuição Industrial (impôt sur les bénéfices)", reference: "Código da CI art. 49 à 51" },
      { code: "IP", libelle: "Imposto Profissional (impôt sur les salaires)", reference: "Código do IP art. 18 et 27" },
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
      const tauxIs = n("IS_TAUX", date);
      const isTheorique = Math.round(resultatFiscal * tauxIs);
      // Art. 49-3 : la contribution n'est pas inférieure à 1 % du volume d'affaires annuel.
      const minimum = Math.round(Math.max(0, e.chiffreAffairesHt) * n("IMPOT_MINIMUM_TAUX", date));
      const impotRetenu: "IS" | "MINIMUM" = isTheorique >= minimum ? "IS" : "MINIMUM";
      const impotExigible = Math.max(isTheorique, minimum);
      // Art. 51 : quatre paiements par conta (mars, juin, septembre, décembre), chacun de 25 % de la dernière contribution.
      const acompte = Math.round((impotExigible * n("IS_ACOMPTES_TAUX", date)) / 4);
      // Art. 49-A : derrama municipale de 2 % du bénéfice imposable.
      const derrama = Math.round(resultatFiscal * n("DERRAMA_TAUX", date));
      return {
        synthese: {
          resultatComptable,
          resultatFiscal,
          tauxIs: pct(tauxIs),
          isTheorique,
          minimum: { code: "MINIMO", libelle: "Imposto mínimo (1 % du volume d'affaires)", montant: minimum },
          impotRetenu,
          impotExigible,
          acomptes: [acompte, acompte, acompte, acompte],
          accessoires: derrama > 0 ? [{ code: "DERRAMA", libelle: "Derrama municipale (2 % du bénéfice imposable)", montant: derrama }] : [],
        },
        detail: { acomptes: "paiements par conta de l'exercice suivant" },
      };
    },

    paie(e) {
      const date = e.dateEffet ?? aujourdhui();
      // Art. 1 : revenus du travail en argent ou en nature.
      const remuneration = e.salaireBrut + (e.avantagesEnNature ?? 0);
      if (!(remuneration >= 0)) throw new ParametreIndisponible("Rémunération invalide");
      const cotisationsLignes: LigneCotisation[] = cotisations(date).map(({ principale: _p, ...t }) => ({
        ...t,
        montantSalarial: Math.round(remuneration * t.tauxSalarial),
        montantPatronal: Math.round(remuneration * t.tauxPatronal),
      }));
      const totalRetenueSalariale = cotisationsLignes.reduce((s, l) => s + l.montantSalarial, 0);
      const totalChargePatronale = cotisationsLignes.reduce((s, l) => s + l.montantPatronal, 0);

      // Art. 27 : taux du tranche appliqué au revenu entier, moins la parcelle à abattre (DECIRF : sur le brut payé).
      const taux = valeurTranche(lire.bareme("ITS_BAREME_MENSUEL", date), remuneration);
      const parcelle = valeurTranche(lire.bareme("IP_PARCELLE_A_ABATTRE", date), remuneration);
      const ip = Math.max(0, Math.round(remuneration * taux - parcelle));
      const impots: LigneImpotSalaire[] = [{ code: "IP", libelle: "Imposto Profissional", base: remuneration, montant: ip }];

      const synthese = {
        salaireBrut: e.salaireBrut,
        cotisations: cotisationsLignes,
        impots,
        totalRetenueSalariale,
        totalImpotsSalarie: ip,
        totalChargePatronale,
        impotsEmployeur: [],
        totalImpotsEmployeur: 0,
        coutTotalEmployeur: remuneration + totalChargePatronale,
        netAPayer: e.salaireBrut - totalRetenueSalariale - ip,
      };
      return { synthese, detail: { remuneration, taux, parcelle } };
    },

    cotisationsSociales(dateEffet) {
      return cotisations(dateEffet ?? aujourdhui());
    },
  };
}
