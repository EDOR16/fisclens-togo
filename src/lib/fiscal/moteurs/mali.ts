/**
 * Moteur fiscal du Mali : EN PRÉPARATION.
 *
 * Écrit d'après le CGI (loi n° 06-067) dans la version publiée par la DGI, à jour
 * du 02/08/2017, et le tableau des cotisations du CLEISS au 01/01/2025. Les lois de
 * finances postérieures n'ont pas pu être lues : ses paramètres ne sont pas validés,
 * il n'est pas dans MOTEURS et aucune route ne l'appelle.
 *
 * Non traités : impôt synthétique et réel simplifié, indemnités exonérées
 * (transport, caisse, représentation…), indemnité de dépaysement des expatriés,
 * enfants majeurs infirmes, exonérations temporaires de contribution forfaitaire.
 */

import { ParametreIndisponible, appliquerBaremeProgressif, type LecteurParametres } from "@/lib/pays/parametres";
import type { LigneCotisation, LigneImpotSalaire, MoteurFiscal, TauxCotisation } from "../moteur";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const pct = (x: number) => Math.round(x * 100 * 1e6) / 1e6;
const auMillierInferieur = (x: number) => Math.floor((x + 1e-6) / 1000) * 1000; // 1e-6 : absorbe les erreurs des flottants (1 455 000 × 0,7 = 1 018 499,999…)

export function creerMoteurMali(lire: LecteurParametres): MoteurFiscal {
  const n = lire.nombre;

  function cotisations(date: string, tauxAccidentTravail?: number): TauxCotisation[] {
    const lignes: TauxCotisation[] = [
      { code: "INPS_RETRAITE", libelle: "Vieillesse, invalidité, décès", organisme: "INPS", tauxSalarial: n("INPS_RETRAITE_SALARIALE", date), tauxPatronal: n("INPS_RETRAITE_PATRONALE", date), principale: true },
      { code: "INPS_AMO", libelle: "Assurance maladie obligatoire", organisme: "INPS", tauxSalarial: n("INPS_AMO_SALARIALE", date), tauxPatronal: n("INPS_AMO_PATRONALE", date), principale: false },
      { code: "INPS_PF", libelle: "Prestations familiales et maternité", organisme: "INPS", tauxSalarial: 0, tauxPatronal: n("INPS_PRESTATIONS_FAMILIALES", date), principale: false },
    ];
    if (tauxAccidentTravail !== undefined) {
      const min = n("INPS_ACCIDENT_TRAVAIL_MIN", date);
      const max = n("INPS_ACCIDENT_TRAVAIL_MAX", date);
      if (!(tauxAccidentTravail >= min && tauxAccidentTravail <= max)) {
        throw new ParametreIndisponible(`Taux d'accident du travail hors de la plage INPS (${pct(min)} % à ${pct(max)} %)`);
      }
      lignes.push({ code: "INPS_AT", libelle: "Accidents du travail et maladies professionnelles", organisme: "INPS", tauxSalarial: 0, tauxPatronal: tauxAccidentTravail, principale: false });
    }
    return lignes;
  }

  return {
    pays: lire.pays,
    administrationFiscale: { nom: "Direction générale des Impôts", sigle: "DGI" },
    impots: [
      { code: "TVA", libelle: "Taxe sur la valeur ajoutée", reference: "CGI Mali art. 229" },
      { code: "IS", libelle: "Impôt sur les sociétés", reference: "CGI Mali art. 85" },
      { code: "IMF", libelle: "Minimum forfaitaire d'imposition", reference: "CGI Mali art. 86" },
      { code: "ITS", libelle: "Impôt sur les traitements et salaires", reference: "CGI Mali art. 1 à 12-B" },
      { code: "CFE", libelle: "Contribution forfaitaire à la charge des employeurs", reference: "CGI Mali art. 159 et 160" },
      { code: "TFP", libelle: "Taxe de formation professionnelle", reference: "CGI Mali art. 183 et 184" },
      { code: "TEJ", libelle: "Taxe emploi jeunes", reference: "CGI Mali art. 185-A et 185-B" },
      { code: "TL", libelle: "Taxe logement", reference: "Loi n° 85-35, art. 2" },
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
      // Art. 85 : base arrondie au millier inférieur.
      const baseImposable = auMillierInferieur(resultatFiscal);
      const tauxIs = n("IS_TAUX", date);
      const isTheorique = Math.round(baseImposable * tauxIs);
      // Art. 86 : 1 % du CA HT arrondi au millier inférieur, dû même en cas de déficit.
      const caArrondi = auMillierInferieur(Math.max(0, e.chiffreAffairesHt));
      const imf = Math.round(caArrondi * n("IMPOT_MINIMUM_TAUX", date));
      const impotRetenu: "IS" | "MINIMUM" = isTheorique >= imf ? "IS" : "MINIMUM";
      const impotExigible = Math.max(isTheorique, imf);
      // LPF art. 278 : trois acomptes l'année suivante, chacun du quart de cette imposition (mars, juillet, novembre).
      const acompte = Math.round((impotExigible * n("IS_ACOMPTES_TAUX", date)) / 3);
      return {
        synthese: {
          resultatComptable,
          resultatFiscal,
          tauxIs: pct(tauxIs),
          isTheorique,
          minimum: { code: "IMF", libelle: "Minimum forfaitaire d'imposition", montant: imf },
          impotRetenu,
          impotExigible,
          acomptes: [acompte, acompte, acompte],
          accessoires: [],
        },
        detail: { baseImposable, chiffreAffairesArrondi: caArrondi, acomptes: "acomptes de l'exercice suivant" },
      };
    },

    paie(e) {
      const date = e.dateEffet ?? aujourdhui();
      if (e.tauxRisquesProfessionnels === undefined) {
        throw new ParametreIndisponible("Mali : le taux d'accident du travail de l'entreprise est nécessaire (1 à 4 %)");
      }
      const enfants = e.nombreChargesFamille ?? 0;
      if (!(enfants >= 0 && Number.isInteger(enfants))) throw new ParametreIndisponible("Nombre d'enfants à charge invalide");

      const avantages = e.avantagesEnNature ?? 0;
      const remuneration = e.salaireBrut + avantages;
      // Cotisations sur la totalité du salaire, sans plafond (CLEISS).
      const cotisationsLignes: LigneCotisation[] = cotisations(date, e.tauxRisquesProfessionnels).map(({ principale: _p, ...t }) => ({
        ...t,
        montantSalarial: Math.round(remuneration * t.tauxSalarial),
        montantPatronal: Math.round(remuneration * t.tauxPatronal),
      }));
      const totalRetenueSalariale = cotisationsLignes.reduce((s, l) => s + l.montantSalarial, 0);
      const totalChargePatronale = cotisationsLignes.reduce((s, l) => s + l.montantPatronal, 0);

      // ITS : calcul annuel (art. 7 à 12-B), retenu par douzième.
      const brutImposable = e.salaireBrut + avantages * n("ITS_AVANTAGES_NATURE_TAUX", date);
      const retraite = cotisationsLignes.find((l) => l.code === "INPS_RETRAITE")!.montantSalarial;
      const retraiteDeductible = Math.min(retraite, brutImposable * n("ITS_RETRAITE_DEDUCTIBLE_MAX", date));
      const revenuAnnuel = (brutImposable - retraiteDeductible) * 12;
      const impotBrutAnnuel = appliquerBaremeProgressif(lire.bareme("ITS_BAREME_ANNUEL", date), revenuAnnuel);
      const tauxReduction =
        (e.marie ? n("ITS_REDUCTION_MARIE", date) : 0) + Math.min(enfants, n("ITS_ENFANTS_MAX", date)) * n("ITS_REDUCTION_PAR_ENFANT", date);
      const impotLiquide = impotBrutAnnuel * (1 - tauxReduction);
      // Art. 12-A et 12-B : le taux réel (impôt liquidé / revenu) est diminué de deux points.
      const tauxReel = revenuAnnuel > 0 ? impotLiquide / revenuAnnuel : 0;
      const tauxApplique = Math.max(0, tauxReel - n("ITS_REDUCTION_POINTS", date));
      const itsAnnuel = revenuAnnuel * tauxApplique;
      const its = Math.round(itsAnnuel / 12);

      const impots: LigneImpotSalaire[] = [{ code: "ITS", libelle: "Impôt sur les traitements et salaires", base: Math.round(revenuAnnuel / 12), montant: its }];
      const baseTaxes = auMillierInferieur(remuneration);
      const employeur: LigneImpotSalaire[] = e.exonereTaxePatronale
        ? []
        : [
            { code: "CFE", libelle: "Contribution forfaitaire à la charge des employeurs", base: baseTaxes, montant: Math.round(baseTaxes * n("CONTRIBUTION_FORFAITAIRE_EMPLOYEURS_TAUX", date)) },
            { code: "TFP", libelle: "Taxe de formation professionnelle", base: baseTaxes, montant: Math.round(baseTaxes * n("TAXE_FPC_TAUX", date)) },
            { code: "TEJ", libelle: "Taxe emploi jeunes", base: baseTaxes, montant: Math.round(baseTaxes * n("TAXE_EMPLOI_JEUNES_TAUX", date)) },
            { code: "TL", libelle: "Taxe logement", base: remuneration, montant: Math.round(remuneration * n("TAXE_LOGEMENT_TAUX", date)) },
          ];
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
      return { synthese, detail: { remuneration, brutImposable, retraiteDeductible, revenuAnnuel, impotBrutAnnuel, tauxReduction, tauxReel, tauxApplique, itsAnnuel } };
    },

    cotisationsSociales(dateEffet, entreprise) {
      return cotisations(dateEffet ?? aujourdhui(), entreprise?.tauxRisquesProfessionnels);
    },
  };
}
