/**
 * Moteur fiscal du Bénin : EN PRÉPARATION.
 *
 * Écrit d'après le CGI du Bénin (loi n° 2021-15, à jour de la loi de finances
 * 2026, loi n° 2025-22) et la page de la CNSS sur ses taux. Ses paramètres ne
 * sont pas validés : il n'est pas dans MOTEURS et aucune route ne l'appelle.
 *
 * Arrondis (CGI art. 514) : la base imposable des impôts du livre 1 (IS, ITS,
 * VPS) est arrondie au millier inférieur ; les montants dus à la dizaine la plus
 * proche. La TVA (livre 2) et les cotisations CNSS sont arrondies au franc.
 */

import { ParametreIndisponible, appliquerBaremeProgressif, type LecteurParametres } from "@/lib/pays/parametres";
import type { LigneCotisation, LigneImpotSalaire, MoteurFiscal, TauxCotisation } from "../moteur";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
/** CGI art. 514-4 : base au millier de francs inférieur. */
const millierInferieur = (x: number) => Math.floor(x / 1000) * 1000;
/** CGI art. 514-5 : montant à la dizaine de francs la plus proche. */
const dizaine = (x: number) => Math.round(x / 10) * 10;
const pct = (x: number) => Math.round(x * 100 * 1e6) / 1e6;

export function creerMoteurBenin(lire: LecteurParametres): MoteurFiscal {
  const n = lire.nombre;

  function cotisations(date: string, tauxRisquesProfessionnels?: number): TauxCotisation[] {
    const lignes: TauxCotisation[] = [
      { code: "CNSS_PENSION", libelle: "Pension (vieillesse, invalidité, décès)", organisme: "CNSS", tauxSalarial: n("CNSS_PENSION_SALARIALE", date), tauxPatronal: n("CNSS_PENSION_PATRONALE", date), principale: true },
      { code: "CNSS_PF", libelle: "Prestations familiales", organisme: "CNSS", tauxSalarial: 0, tauxPatronal: n("CNSS_PRESTATIONS_FAMILIALES", date), principale: false },
    ];
    if (tauxRisquesProfessionnels !== undefined) {
      const min = n("CNSS_RISQUES_PRO_MIN", date);
      const max = n("CNSS_RISQUES_PRO_MAX", date);
      if (!(tauxRisquesProfessionnels >= min && tauxRisquesProfessionnels <= max)) {
        throw new ParametreIndisponible(`Taux de risques professionnels hors de la plage CNSS (${pct(min)} % à ${pct(max)} %)`);
      }
      lignes.push({ code: "CNSS_RP", libelle: "Risques professionnels", organisme: "CNSS", tauxSalarial: 0, tauxPatronal: tauxRisquesProfessionnels, principale: false });
    }
    return lignes;
  }

  return {
    pays: lire.pays,
    administrationFiscale: { nom: "Direction générale des impôts", sigle: "DGI" },
    impots: [
      { code: "TVA", libelle: "Taxe sur la valeur ajoutée", reference: "CGI Bénin art. 241" },
      { code: "IS", libelle: "Impôt sur les sociétés", reference: "CGI Bénin art. 46" },
      { code: "IMPOT_MINIMUM", libelle: "Minimum de perception de l'IS", reference: "CGI Bénin art. 47" },
      { code: "ITS", libelle: "Impôt sur les traitements et salaires", reference: "CGI Bénin art. 125" },
      { code: "VPS", libelle: "Versement patronal sur salaires", reference: "CGI Bénin art. 194" },
    ],

    tva(e) {
      if (e.ventesTauxReduitHt) throw new ParametreIndisponible("Bénin : le CGI ne prévoit pas de taux réduit de TVA");
      const date = e.dateEffet ?? aujourdhui();
      const taux = n("TVA_TAUX_NORMAL", date);
      const tvaCollectee = Math.round(e.ventesTaxablesHt * taux);
      const tvaDeductibleTotale = Math.round(e.tvaDeductibleImmobilisations) + Math.round(e.tvaDeductibleBiensServices);
      // CGI Bénin : le prorata de déduction est arrondi à l'unité immédiatement supérieure.
      const prorataApplique = Math.min(100, Math.ceil(e.prorataDeductionPct ?? 100));
      const tvaDeductibleApresProrata = Math.round((tvaDeductibleTotale * prorataApplique) / 100);
      const creditReportePrecedent = e.creditReportePrecedent ?? 0;
      const deductions = tvaDeductibleApresProrata + creditReportePrecedent;
      const synthese = {
        tauxNormal: pct(taux),
        tvaCollectee,
        tvaDeductibleTotale,
        prorataApplique,
        tvaDeductibleApresProrata,
        creditReportePrecedent,
        retenuesImputables: 0,
        tvaNetteDue: Math.max(0, tvaCollectee - deductions),
        creditReportable: Math.max(0, deductions - tvaCollectee),
      };
      return { synthese, detail: { ...synthese, ventesTaxablesHt: e.ventesTaxablesHt, ventesExonereesHt: e.ventesExonereesHt ?? 0 } };
    },

    impotSocietes(e) {
      const date = e.dateEffet ?? aujourdhui();
      const activite = e.activite ?? "GENERAL";
      if (e.produitsEncaissables === undefined) {
        throw new ParametreIndisponible("Bénin : le minimum d'IS se calcule sur les produits encaissables (CGI art. 47-2), absents du calcul");
      }

      const resultatComptable = e.totalProduits - e.totalCharges;
      const resultatFiscal = Math.max(0, resultatComptable + (e.reintegrationsFiscales ?? 0) - (e.deductionsFiscales ?? 0));
      const baseImposable = millierInferieur(resultatFiscal);
      const tauxIs = activite === "INDUSTRIE" || activite === "ENSEIGNEMENT_PRIVE" ? n("IS_TAUX_REDUIT", date) : n("IS_TAUX", date);
      const isTheorique = dizaine(baseImposable * tauxIs);

      const tauxMinimum =
        activite === "BTP" ? n("IMPOT_MINIMUM_TAUX_BTP", date) : activite === "IMMOBILIER" ? n("IMPOT_MINIMUM_TAUX_IMMOBILIER", date) : n("IMPOT_MINIMUM_TAUX", date);
      const baseMinimum = millierInferieur(Math.max(0, e.produitsEncaissables));
      const minimum = dizaine(Math.max(n("IMPOT_MINIMUM_PLANCHER", date), baseMinimum * tauxMinimum));

      const impotRetenu: "IS" | "MINIMUM" = isTheorique >= minimum ? "IS" : "MINIMUM";
      const impotExigible = Math.max(isTheorique, minimum);
      // CGI art. 51 : quatre acomptes (10 mars, juin, septembre, décembre), chacun le quart de l'impôt de l'année précédente.
      const acompte = dizaine((e.impotExercicePrecedent ?? impotExigible) / 4);
      const redevanceOrtb = n("REDEVANCE_ORTB_IS", date);

      return {
        synthese: {
          resultatComptable,
          resultatFiscal,
          tauxIs: pct(tauxIs),
          isTheorique,
          minimum: { code: "IMPOT_MINIMUM", libelle: "Minimum de perception", montant: minimum },
          impotRetenu,
          impotExigible,
          acomptes: [acompte, acompte, acompte, acompte],
          accessoires: [{ code: "ORTB", libelle: "Redevance ORTB, payée avec l'acompte du 10 mars", montant: redevanceOrtb }],
        },
        detail: { activite, baseImposable, produitsEncaissables: e.produitsEncaissables, baseMinimum, tauxMinimum: pct(tauxMinimum), redevanceOrtb },
      };
    },

    paie(e) {
      const date = e.dateEffet ?? aujourdhui();
      const mois = Number(date.slice(5, 7));
      if (e.tauxRisquesProfessionnels === undefined) {
        throw new ParametreIndisponible("Bénin : le taux de risques professionnels de l'entreprise (1 à 4 %, fixé par la CNSS) est nécessaire");
      }
      // CGI art. 122 et CNSS : l'assiette comprend les avantages en nature.
      const remuneration = e.salaireBrut + (e.avantagesEnNature ?? 0);

      const cotisationsLignes: LigneCotisation[] = cotisations(date, e.tauxRisquesProfessionnels).map(({ principale: _p, ...t }) => ({
        ...t,
        montantSalarial: Math.round(remuneration * t.tauxSalarial),
        montantPatronal: Math.round(remuneration * t.tauxPatronal),
      }));
      const totalRetenueSalariale = cotisationsLignes.reduce((s, l) => s + l.montantSalarial, 0);
      const totalChargePatronale = cotisationsLignes.reduce((s, l) => s + l.montantPatronal, 0);

      // ITS (art. 122 et 125) : barème mensuel sur le brut imposable. Le CGI ne prévoit
      // ni déduction de la cotisation CNSS salariale ni réduction pour charges de famille.
      const bareme = lire.bareme("ITS_BAREME_MENSUEL", date);
      const baseIts = millierInferieur(remuneration);
      const its = dizaine(appliquerBaremeProgressif(bareme, baseIts));
      const premiereTranche = bareme[0].jusqua ?? Infinity;
      // Redevance ORTB (art. 125-2) : 1 000 en mars ; 3 000 en juin, sauf revenu dans la première tranche.
      const ortb = mois === 3 ? n("REDEVANCE_ORTB_MARS", date) : mois === 6 && baseIts > premiereTranche ? n("REDEVANCE_ORTB_JUIN", date) : 0;
      const impots: LigneImpotSalaire[] = [{ code: "ITS", libelle: "Impôt sur les traitements et salaires", base: baseIts, montant: its }];
      if (ortb > 0) impots.push({ code: "ORTB", libelle: "Redevance ORTB", base: baseIts, montant: ortb });
      const totalImpotsSalarie = its + ortb;

      // VPS (art. 191 à 194) : même base que l'ITS ; 2 % pour l'enseignement privé.
      const tauxVps = e.activite === "ENSEIGNEMENT_PRIVE" ? n("VPS_TAUX_ENSEIGNEMENT_PRIVE", date) : n("VPS_TAUX", date);
      const vps = e.exonereTaxePatronale ? 0 : dizaine(baseIts * tauxVps);
      const impotsEmployeur: LigneImpotSalaire[] = [{ code: "VPS", libelle: "Versement patronal sur salaires", base: baseIts, montant: vps }];

      const synthese = {
        salaireBrut: e.salaireBrut,
        cotisations: cotisationsLignes,
        impots,
        totalRetenueSalariale,
        totalImpotsSalarie,
        totalChargePatronale,
        impotsEmployeur,
        totalImpotsEmployeur: vps,
        coutTotalEmployeur: remuneration + totalChargePatronale + vps,
        netAPayer: e.salaireBrut - totalRetenueSalariale - totalImpotsSalarie,
      };
      return { synthese, detail: { remuneration, baseIts, its, redevanceOrtb: ortb, tauxVps: pct(tauxVps), vps } };
    },

    cotisationsSociales(dateEffet, entreprise) {
      return cotisations(dateEffet ?? aujourdhui(), entreprise?.tauxRisquesProfessionnels);
    },
  };
}
