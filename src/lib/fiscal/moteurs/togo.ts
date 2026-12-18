/**
 * Moteur fiscal du Togo : implémentation de MoteurFiscal.
 *
 * Il appelle les fonctions existantes de src/lib/fiscal/togo-rules.ts, sans
 * changer aucun calcul, et range leur résultat dans la forme commune. Le
 * résultat togolais complet reste dans `detail` pour les écrans et les exports.
 */

import type { MoteurFiscal, TauxCotisation } from "../moteur";
import { ParametreIndisponible } from "@/lib/pays/parametres";
import { calculateTogoIS, calculateTogoPayroll, calculateTogoTva, tauxSociauxTogo } from "../togo-rules";

function cotisationsTogo(dateEffet?: string): TauxCotisation[] {
  const t = tauxSociauxTogo(dateEffet);
  return [
    { code: "CNSS", libelle: "Caisse nationale de sécurité sociale", organisme: "CNSS", tauxSalarial: t.CNSS_SALARIALE, tauxPatronal: t.CNSS_PATRONALE, principale: true },
    { code: "AMU", libelle: "Assurance maladie universelle", organisme: "INAM", tauxSalarial: t.AMU_SALARIALE, tauxPatronal: t.AMU_PATRONALE, principale: false },
  ];
}

export const moteurTogo: MoteurFiscal = {
  pays: "TG",
  administrationFiscale: { nom: "Office togolais des recettes", sigle: "OTR" },
  impots: [
    { code: "TVA", libelle: "Taxe sur la valeur ajoutée", reference: "CGI Togo art. 172-201" },
    { code: "IS", libelle: "Impôt sur les sociétés", reference: "CGI Togo art. 113" },
    { code: "MFP", libelle: "Minimum forfaitaire de perception", reference: "CGI Togo art. 120" },
    { code: "IRPP", libelle: "IRPP sur traitements et salaires", reference: "CGI Togo art. 74" },
  ],

  tva(e) {
    if (e.ventesTauxReduitHt) throw new ParametreIndisponible("Togo : aucun taux réduit de TVA n'est paramétré");
    const r = calculateTogoTva({
      ventesTaxablesHt: e.ventesTaxablesHt,
      ventesExonereesHt: e.ventesExonereesHt,
      achatsImmoTva: e.tvaDeductibleImmobilisations,
      achatsBiensServicesTva: e.tvaDeductibleBiensServices,
      creditReportePrecedent: e.creditReportePrecedent,
      prorataDeductionPct: e.prorataDeductionPct,
      dateEffet: e.dateEffet,
    });
    return {
      synthese: {
        tauxNormal: r.tauxTva,
        tvaCollectee: r.tvaCollectee,
        tvaDeductibleTotale: r.tvaDeductibleTotale,
        prorataApplique: r.prorataApplique,
        tvaDeductibleApresProrata: r.tvaDeductibleApresProrata,
        creditReportePrecedent: r.creditReportePrecedent,
        retenuesImputables: r.precompteMarchesPublics,
        tvaNetteDue: r.tvaNetteDue,
        creditReportable: r.creditReportable,
      },
      detail: r,
    };
  },

  impotSocietes(e) {
    const r = calculateTogoIS(e);
    return {
      synthese: {
        resultatComptable: r.resultatComptable,
        resultatFiscal: r.resultatFiscal,
        tauxIs: r.tauxIs,
        isTheorique: r.isTheorique,
        minimum: { code: "MFP", libelle: "Minimum forfaitaire de perception", montant: r.mfpTheorique },
        impotRetenu: r.impotRetenu === "IS" ? "IS" : "MINIMUM",
        impotExigible: r.impotExigible,
        acomptes: [r.acompte1, r.acompte2, r.acompte3, r.acompte4],
        accessoires: [],
      },
      detail: r,
    };
  },

  paie(e) {
    const r = calculateTogoPayroll(e);
    const [cnss, amu] = cotisationsTogo(e.dateEffet);
    return {
      synthese: {
        salaireBrut: r.salaireBrut,
        cotisations: [
          { ...cnss, montantSalarial: r.cnssSalariale, montantPatronal: r.cnssPatronale },
          { ...amu, montantSalarial: r.amuSalariale, montantPatronal: r.amuPatronale },
        ].map(({ principale: _p, ...l }) => l),
        impots: [{ code: "IRPP", libelle: "IRPP sur salaires", base: r.baseImposableIrpp, montant: r.irppNet }],
        totalRetenueSalariale: r.totalRetenueSalariale,
        totalImpotsSalarie: r.irppNet,
        totalChargePatronale: r.totalChargePatronale,
        impotsEmployeur: [],
        totalImpotsEmployeur: 0,
        coutTotalEmployeur: r.coutTotalEmployeur,
        netAPayer: r.netAPayer,
      },
      detail: r,
    };
  },

  cotisationsSociales: cotisationsTogo,
};
