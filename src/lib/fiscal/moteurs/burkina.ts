/**
 * Moteur fiscal du Burkina Faso : EN PRÉPARATION.
 *
 * Écrit d'après le CGI (loi n° 058-2017/AN) version 2024 publiée par la DGI, les
 * exposés des motifs des LF 2025, LFR 2025 et LF 2026 (sans changement sur ces
 * taux) et la page « Cotisations sociales » de la CNSS. Ses paramètres ne sont pas
 * validés : il n'est pas dans MOTEURS et aucune route ne l'appelle.
 *
 * Non traités : CGA (réductions de 50 % du minimum et de 20 % de la TPA), RAMU,
 * plancher des cotisations au SMIG, contribution des micro-entreprises.
 */

import { ParametreIndisponible, appliquerBaremeProgressif, valeurTranche, type LecteurParametres } from "@/lib/pays/parametres";
import type { LigneCotisation, LigneImpotSalaire, MoteurFiscal, TauxCotisation } from "../moteur";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const pct = (x: number) => Math.round(x * 100 * 1e6) / 1e6;

export function creerMoteurBurkina(lire: LecteurParametres): MoteurFiscal {
  const n = lire.nombre;

  function cotisations(date: string): TauxCotisation[] {
    return [
      { code: "CNSS_PENSION", libelle: "Assurance vieillesse", organisme: "CNSS", tauxSalarial: n("CNSS_PENSION_SALARIALE", date), tauxPatronal: n("CNSS_PENSION_PATRONALE", date), principale: true },
      { code: "CNSS_PF", libelle: "Prestations familiales", organisme: "CNSS", tauxSalarial: 0, tauxPatronal: n("CNSS_PRESTATIONS_FAMILIALES", date), principale: false },
      { code: "CNSS_RP", libelle: "Risques professionnels", organisme: "CNSS", tauxSalarial: 0, tauxPatronal: n("CNSS_RISQUES_PROFESSIONNELS", date), principale: false },
    ];
  }

  return {
    pays: lire.pays,
    administrationFiscale: { nom: "Direction générale des Impôts", sigle: "DGI" },
    impots: [
      { code: "TVA", libelle: "Taxe sur la valeur ajoutée", reference: "CGI Burkina art. 317" },
      { code: "IS", libelle: "Impôt sur les sociétés", reference: "CGI Burkina art. 87" },
      { code: "MFP", libelle: "Minimum forfaitaire de perception", reference: "CGI Burkina art. 88 à 90" },
      { code: "IUTS", libelle: "Impôt unique sur les traitements et salaires", reference: "CGI Burkina art. 105 à 113" },
      { code: "TPA", libelle: "Taxe patronale et d'apprentissage", reference: "CGI Burkina art. 227 à 229" },
    ],

    tva(e) {
      const date = e.dateEffet ?? aujourdhui();
      const tauxNormal = n("TVA_TAUX_NORMAL", date);
      const tauxReduit = n("TVA_TAUX_REDUIT", date);
      // Art. 317 : fractions de franc arrondies au franc inférieur.
      const tvaCollectee = Math.floor(e.ventesTaxablesHt * tauxNormal + 1e-6) + Math.floor((e.ventesTauxReduitHt ?? 0) * tauxReduit + 1e-6);
      const tvaDeductibleTotale = Math.round(e.tvaDeductibleImmobilisations) + Math.round(e.tvaDeductibleBiensServices);
      const prorataApplique = e.prorataDeductionPct ?? 100;
      const tvaDeductibleApresProrata = Math.floor((tvaDeductibleTotale * prorataApplique) / 100 + 1e-6);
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
      const regime = e.regimeImposition ?? "REEL_NORMAL";
      const resultatComptable = e.totalProduits - e.totalCharges;
      const resultatFiscal = Math.max(0, resultatComptable + (e.reintegrationsFiscales ?? 0) - (e.deductionsFiscales ?? 0));
      // Art. 87 : fraction inférieure à 1 000 francs négligée.
      const baseImposable = Math.floor(resultatFiscal / 1000) * 1000;
      const tauxIs = n("IS_TAUX", date);
      const isTheorique = Math.round(baseImposable * tauxIs);

      // Art. 89 : 0,5 % du CA HT arrondi aux 100 000 inférieurs, avec un minimum selon le régime.
      const plancher = regime === "REEL_SIMPLIFIE" ? n("IMPOT_MINIMUM_PLANCHER_SIMPLIFIE", date) : n("IMPOT_MINIMUM_PLANCHER", date);
      const caArrondi = Math.floor(Math.max(0, e.chiffreAffairesHt) / 100_000) * 100_000;
      // Stations-service (activité exclusive) : le minimum seul.
      const mfp = e.activite === "STATION_SERVICE_GAZ" ? plancher : Math.max(plancher, Math.round(caArrondi * n("IMPOT_MINIMUM_TAUX", date)));

      const impotRetenu: "IS" | "MINIMUM" = isTheorique >= mfp ? "IS" : "MINIMUM";
      const impotExigible = Math.max(isTheorique, mfp);
      // Art. 91 : trois acomptes égaux l'exercice suivant, sur 75 % de cet impôt (15 juillet, 15 octobre, 15 janvier).
      const acompte = Math.round((impotExigible * n("IS_ACOMPTES_TAUX", date)) / 3);

      return {
        synthese: {
          resultatComptable,
          resultatFiscal,
          tauxIs: pct(tauxIs),
          isTheorique,
          minimum: { code: "MFP", libelle: "Minimum forfaitaire de perception", montant: mfp },
          impotRetenu,
          impotExigible,
          acomptes: [acompte, acompte, acompte],
          accessoires: [],
        },
        detail: { regime, baseImposable, chiffreAffairesArrondi: caArrondi, acomptes: "acomptes de l'exercice suivant" },
      };
    },

    paie(e) {
      const date = e.dateEffet ?? aujourdhui();
      if (e.salaireBase === undefined) {
        throw new ParametreIndisponible("Burkina Faso : le salaire de base catégoriel est nécessaire (abattements de l'IUTS, art. 111)");
      }
      const indLogement = e.indemniteLogement ?? 0;
      const indFonction = e.indemniteFonction ?? 0;
      const indTransport = e.indemniteTransport ?? 0;
      if ([e.salaireBase, indLogement, indFonction, indTransport].some((x) => !(x >= 0)) || e.salaireBase + indLogement + indFonction + indTransport > e.salaireBrut) {
        throw new ParametreIndisponible("Burkina Faso : salaire de base et indemnités doivent être positifs et compris dans le salaire brut");
      }
      const charges = e.nombreChargesFamille ?? 0;
      if (!(charges >= 0 && Number.isInteger(charges))) throw new ParametreIndisponible("Nombre de charges de famille invalide");

      const remuneration = e.salaireBrut + (e.avantagesEnNature ?? 0);
      const assiette = Math.min(remuneration, n("CNSS_PLAFOND", date));
      const cotisationsLignes: LigneCotisation[] = cotisations(date).map(({ principale: _p, ...t }) => ({
        ...t,
        montantSalarial: Math.round(assiette * t.tauxSalarial),
        montantPatronal: Math.round(assiette * t.tauxPatronal),
      }));
      const totalRetenueSalariale = cotisationsLignes.reduce((s, l) => s + l.montantSalarial, 0);
      const totalChargePatronale = cotisationsLignes.reduce((s, l) => s + l.montantPatronal, 0);

      // IUTS (art. 106, 111 à 113).
      const brutReference = remuneration - totalRetenueSalariale; // « salaire brut » de l'art. 106
      const franchise = (montant: number, taux: number, plafond: number) => Math.min(montant, brutReference * taux, plafond);
      const franchises =
        franchise(indLogement, n("IUTS_FRANCHISE_LOGEMENT_TAUX", date), n("IUTS_FRANCHISE_LOGEMENT_PLAFOND", date)) +
        franchise(indFonction, n("IUTS_FRANCHISE_FONCTION_TAUX", date), n("IUTS_FRANCHISE_FONCTION_PLAFOND", date)) +
        franchise(indTransport, n("IUTS_FRANCHISE_TRANSPORT_TAUX", date), n("IUTS_FRANCHISE_TRANSPORT_PLAFOND", date));
      const retraiteDeductible = Math.min(totalRetenueSalariale, e.salaireBase * n("IUTS_RETRAITE_DEDUCTIBLE_MAX", date));
      const abattement = e.salaireBase * (e.categorieSuperieure ? n("IUTS_ABATTEMENT_TAUX_CADRES", date) : n("IUTS_ABATTEMENT_TAUX", date));
      // Barème par tranches de 100 francs (0 à 30 000, 30 100 à 50 000…) : base arrondie à la centaine inférieure.
      const revenuImposable = Math.max(0, Math.floor((remuneration - retraiteDeductible - abattement - franchises + 1e-6) / 100) * 100);
      const impotBrut = appliquerBaremeProgressif(lire.bareme("ITS_BAREME_MENSUEL", date), revenuImposable);
      const tauxReduction = charges === 0 ? 0 : valeurTranche(lire.bareme("IUTS_REDUCTION_FAMILLE", date), charges);
      const iuts = Math.round(impotBrut * (1 - tauxReduction));

      const impots: LigneImpotSalaire[] = [{ code: "IUTS", libelle: "Impôt unique sur les traitements et salaires", base: revenuImposable, montant: iuts }];
      const employeur: LigneImpotSalaire[] = e.exonereTaxePatronale
        ? []
        : [{ code: "TPA", libelle: "Taxe patronale et d'apprentissage", base: remuneration, montant: Math.round(remuneration * n("TPA_TAUX", date)) }];
      const totalImpotsEmployeur = employeur.reduce((s, l) => s + l.montant, 0);

      const synthese = {
        salaireBrut: e.salaireBrut,
        cotisations: cotisationsLignes,
        impots,
        totalRetenueSalariale,
        totalImpotsSalarie: iuts,
        totalChargePatronale,
        impotsEmployeur: employeur,
        totalImpotsEmployeur,
        coutTotalEmployeur: remuneration + totalChargePatronale + totalImpotsEmployeur,
        netAPayer: e.salaireBrut - totalRetenueSalariale - iuts,
      };
      return { synthese, detail: { remuneration, assiette, franchises, retraiteDeductible, abattement, revenuImposable, impotBrut, tauxReduction, charges } };
    },

    cotisationsSociales(dateEffet) {
      return cotisations(dateEffet ?? aujourdhui());
    },
  };
}
