/**
 * Moteur fiscal du Cameroun : EN PRÉPARATION.
 *
 * Écrit d'après le CGI 2026 publié par la DGI (impots.cm), à jour de la loi n° 2025/012
 * portant loi de finances pour 2026, et le tableau des cotisations du CLEISS au
 * 01/01/2024. Ses paramètres ne sont pas validés : il n'est pas dans MOTEURS et aucune
 * route ne l'appelle.
 *
 * Non traités : valorisation des avantages en nature au barème de l'art. 33, prestations
 * familiales du régime agricole (5,65 %), acomptes mensuels d'IS (2,2 % du CA de chaque
 * mois), marge administrée, régimes dérogatoires, IS du secteur numérique, impôt
 * général synthétique.
 */

import { ParametreIndisponible, appliquerBaremeProgressif, valeurTranche, type LecteurParametres } from "@/lib/pays/parametres";
import type { EntreePaie, LigneCotisation, LigneImpotSalaire, MoteurFiscal, TauxCotisation } from "../moteur";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const pct = (x: number) => Math.round(x * 100 * 1e6) / 1e6;
const auMillierInferieur = (x: number) => Math.floor((x + 1e-6) / 1000) * 1000; // 1e-6 : absorbe les erreurs des flottants (1 455 000 × 0,7 = 1 018 499,999…)

export function creerMoteurCameroun(lire: LecteurParametres): MoteurFiscal {
  const n = lire.nombre;
  const cac = (date: string) => n("CENTIMES_ADDITIONNELS_TAUX", date);

  function tauxAccidentTravail(date: string, taux?: number): number {
    const groupes = [n("CNPS_AT_GROUPE_A", date), n("CNPS_AT_GROUPE_B", date), n("CNPS_AT_GROUPE_C", date)];
    if (taux === undefined || !groupes.includes(taux)) {
      throw new ParametreIndisponible(`Cameroun : le taux d'accidents du travail doit être l'un de ${groupes.map(pct).join(" %, ")} %`);
    }
    return taux;
  }

  function cotisations(date: string, tauxAt?: number, activite?: EntreePaie["activite"]): TauxCotisation[] {
    const pf = activite === "ENSEIGNEMENT_PRIVE" ? n("CNPS_PF_ENSEIGNEMENT_PRIVE", date) : n("CNPS_PRESTATIONS_FAMILIALES", date);
    const lignes: TauxCotisation[] = [
      { code: "CNPS_PENSION", libelle: "Assurance pension", organisme: "CNPS", tauxSalarial: n("CNPS_RETRAITE_SALARIALE", date), tauxPatronal: n("CNPS_RETRAITE_PATRONALE", date), principale: true },
      { code: "CNPS_PF", libelle: "Prestations familiales", organisme: "CNPS", tauxSalarial: 0, tauxPatronal: pf, principale: false },
    ];
    // Sans taux connu, la ligne des accidents du travail est omise du tableau (la paie, elle, l'exige).
    if (tauxAt !== undefined) {
      lignes.push({ code: "CNPS_AT", libelle: "Accidents du travail et maladies professionnelles", organisme: "CNPS", tauxSalarial: 0, tauxPatronal: tauxAccidentTravail(date, tauxAt), principale: false });
    }
    return lignes;
  }

  return {
    pays: lire.pays,
    administrationFiscale: { nom: "Direction générale des Impôts", sigle: "DGI" },
    impots: [
      { code: "TVA", libelle: "Taxe sur la valeur ajoutée", reference: "CGI Cameroun art. 142" },
      { code: "IS", libelle: "Impôt sur les sociétés", reference: "CGI Cameroun art. 17 à 23" },
      { code: "IRPP", libelle: "Impôt sur le revenu des personnes physiques (salaires)", reference: "CGI Cameroun art. 29 à 34 et 69" },
      { code: "CAC", libelle: "Centimes additionnels communaux", reference: "CGI Cameroun art. C 83" },
      { code: "CFC", libelle: "Contribution au Crédit Foncier", reference: "Loi n° 77/10 modifiée" },
      { code: "FNE", libelle: "Contribution au Fonds national de l'emploi", reference: "Loi n° 77/10 modifiée" },
      { code: "RAV", libelle: "Redevance audiovisuelle", reference: "Loi sur la redevance audiovisuelle art. 3" },
      { code: "TDL", libelle: "Taxe de développement local", reference: "CGI Cameroun art. C 86" },
    ],

    tva(e) {
      const date = e.dateEffet ?? aujourdhui();
      // Art. 142 et C 83 : 10 % de centimes additionnels sur le principal (17,5 % → 19,25 %).
      const majoration = 1 + cac(date);
      const tauxNormal = n("TVA_TAUX_NORMAL", date) * majoration;
      const tauxReduit = n("TVA_TAUX_REDUIT", date) * majoration;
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
      return { synthese, detail: { ...synthese, tauxPrincipal: pct(n("TVA_TAUX_NORMAL", date)), tauxReduit: pct(tauxReduit), centimesAdditionnels: pct(cac(date)) } };
    },

    impotSocietes(e) {
      const date = e.dateEffet ?? aujourdhui();
      const resultatComptable = e.totalProduits - e.totalCharges;
      const resultatFiscal = Math.max(0, resultatComptable + (e.reintegrationsFiscales ?? 0) - (e.deductionsFiscales ?? 0));
      const baseImposable = auMillierInferieur(resultatFiscal);
      const ca = Math.max(0, e.chiffreAffairesHt);
      const tauxIs = ca <= n("IS_SEUIL_TAUX_REDUIT", date) ? n("IS_TAUX_REDUIT", date) : n("IS_TAUX", date);
      const isTheorique = Math.round(baseImposable * tauxIs);
      // Art. 22-2 et 23 : minimum de perception de 2 % (5 % au régime simplifié) du CA, arrondi au millier inférieur.
      const tauxMinimum = e.regimeImposition === "REEL_SIMPLIFIE" ? n("IMPOT_MINIMUM_TAUX_SIMPLIFIE", date) : n("IMPOT_MINIMUM_TAUX", date);
      const minimum = Math.round(auMillierInferieur(ca) * tauxMinimum);
      const impotRetenu: "IS" | "MINIMUM" = isTheorique >= minimum ? "IS" : "MINIMUM";
      const impotExigible = Math.max(isTheorique, minimum);
      const centimes = Math.round(impotExigible * cac(date));
      return {
        synthese: {
          resultatComptable,
          resultatFiscal,
          tauxIs: pct(tauxIs),
          isTheorique,
          minimum: { code: "MP", libelle: "Minimum de perception", montant: minimum },
          impotRetenu,
          impotExigible,
          // Art. 21 : les acomptes sont mensuels (2 % du CA de chaque mois, plus 10 %) ; FiscLens ne les répartit pas.
          acomptes: [],
          accessoires: [{ code: "CAC", libelle: "Centimes additionnels communaux (10 %)", montant: centimes }],
        },
        detail: { baseImposable, tauxMinimum: pct(tauxMinimum), totalAvecCentimes: impotExigible + centimes },
      };
    },

    paie(e) {
      const date = e.dateEffet ?? aujourdhui();
      const remuneration = e.salaireBrut + (e.avantagesEnNature ?? 0);
      if (!(remuneration >= 0)) throw new ParametreIndisponible("Rémunération invalide");
      tauxAccidentTravail(date, e.tauxRisquesProfessionnels);
      const plafond = n("CNPS_PLAFOND", date);
      const cotisationsLignes: LigneCotisation[] = cotisations(date, e.tauxRisquesProfessionnels, e.activite).map(({ principale: _p, ...t }) => {
        // Pension et prestations familiales plafonnées ; accidents du travail sur la totalité du salaire.
        const assiette = t.code === "CNPS_AT" ? remuneration : Math.min(remuneration, plafond);
        return { ...t, montantSalarial: Math.round(assiette * t.tauxSalarial), montantPatronal: Math.round(assiette * t.tauxPatronal) };
      });
      const totalRetenueSalariale = cotisationsLignes.reduce((s, l) => s + l.montantSalarial, 0);
      const totalChargePatronale = cotisationsLignes.reduce((s, l) => s + l.montantPatronal, 0);
      const pensionSalariale = cotisationsLignes.find((l) => l.code === "CNPS_PENSION")!.montantSalarial;

      // IRPP (art. 29, 34, 69, 71, 81) : 30 % de frais professionnels plafonnés, pension CNPS, 500 000 par an, barème annuel.
      let irpp = 0;
      let revenuAnnuel = 0;
      if (e.salaireBrut >= n("IRPP_SEUIL_EXONERATION", date)) {
        const fraisPro = Math.min(remuneration * n("ITS_ABATTEMENT_FRAIS_PRO", date), n("ITS_FRAIS_PRO_PLAFOND_ANNUEL", date) / 12);
        revenuAnnuel = Math.max(0, (remuneration - fraisPro - pensionSalariale) * 12 - n("IRPP_ABATTEMENT_ANNUEL", date));
        irpp = Math.round(appliquerBaremeProgressif(lire.bareme("ITS_BAREME_ANNUEL", date), revenuAnnuel) / 12);
      }
      const centimes = Math.round(irpp * cac(date));
      const cfc = Math.round(auMillierInferieur(remuneration) * n("CFC_SALARIALE", date));
      const rav = valeurTranche(lire.bareme("RAV_BAREME_MENSUEL", date), e.salaireBrut);
      const tdl = Math.round(valeurTranche(lire.bareme("TDL_BAREME_ANNUEL", date), e.salaireBase ?? e.salaireBrut) / 12);
      const impots: LigneImpotSalaire[] = [
        { code: "IRPP", libelle: "Impôt sur le revenu des personnes physiques", base: Math.round(revenuAnnuel / 12), montant: irpp },
        { code: "CAC", libelle: "Centimes additionnels communaux (10 % de l'IRPP)", base: irpp, montant: centimes },
        { code: "CFC", libelle: "Crédit Foncier, part salariale", base: auMillierInferieur(remuneration), montant: cfc },
        { code: "RAV", libelle: "Redevance audiovisuelle", base: e.salaireBrut, montant: rav },
        { code: "TDL", libelle: "Taxe de développement local", base: e.salaireBase ?? e.salaireBrut, montant: tdl },
      ];
      const totalImpotsSalarie = impots.reduce((s, l) => s + l.montant, 0);

      // Loi n° 77/10 art. 3-3 : l'enseignement privé (et les employeurs exonérés) ne paient ni CFC patronal ni FNE.
      const baseEmployeur = auMillierInferieur(remuneration);
      const employeur: LigneImpotSalaire[] =
        e.exonereTaxePatronale || e.activite === "ENSEIGNEMENT_PRIVE"
          ? []
          : [
              { code: "CFC_PATRONAL", libelle: "Crédit Foncier, part patronale", base: baseEmployeur, montant: Math.round(baseEmployeur * n("CFC_PATRONALE", date)) },
              { code: "FNE", libelle: "Fonds national de l'emploi", base: baseEmployeur, montant: Math.round(baseEmployeur * n("FNE_TAUX", date)) },
            ];
      const totalImpotsEmployeur = employeur.reduce((s, l) => s + l.montant, 0);

      const synthese = {
        salaireBrut: e.salaireBrut,
        cotisations: cotisationsLignes,
        impots,
        totalRetenueSalariale,
        totalImpotsSalarie,
        totalChargePatronale,
        impotsEmployeur: employeur,
        totalImpotsEmployeur,
        coutTotalEmployeur: remuneration + totalChargePatronale + totalImpotsEmployeur,
        netAPayer: e.salaireBrut - totalRetenueSalariale - totalImpotsSalarie,
      };
      return { synthese, detail: { remuneration, revenuAnnuel } };
    },

    cotisationsSociales(dateEffet, entreprise) {
      return cotisations(dateEffet ?? aujourdhui(), entreprise?.tauxRisquesProfessionnels);
    },
  };
}
