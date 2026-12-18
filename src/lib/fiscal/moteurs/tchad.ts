/**
 * Moteur fiscal du Tchad : EN PRÉPARATION.
 *
 * Écrit d'après le CGI édition 2026 de la DGI (qui intègre la loi n° 008/AN/SENAT/2025
 * portant LF 2026). Les cotisations CNPS viennent d'une source secondaire
 * (africarrieres.com, qui cite les décrets de 2007 et 2009) : aucun texte officiel n'en a
 * été lu. Ses paramètres ne sont pas validés : il n'est pas dans MOTEURS et aucune route
 * ne l'appelle.
 *
 * Non traités : barème mensuel de retenue fourni par l'administration (art. 847), le
 * moteur annualise le barème de l'art. 1 ; plafonds des avantages en nature (art. 46) ;
 * exonérations de l'art. 45 ; taux réduit spécifique du ciment ; IS à 25 % du secteur de
 * l'énergie (seule l'activité INDUSTRIE est reconnue) ; seuil de 100 000 F de la taxe
 * d'apprentissage (art. 174) ; acomptes d'IS par tiers (art. 841) ; LF 2027.
 */

import { ParametreIndisponible, appliquerBaremeProgressif, type LecteurParametres } from "@/lib/pays/parametres";
import type { EntreePaie, LigneCotisation, LigneImpotSalaire, MoteurFiscal, TauxCotisation } from "../moteur";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const pct = (x: number) => Math.round(x * 100 * 1e6) / 1e6;
const aLaDizaine = (x: number) => Math.round(x / 10) * 10;

export function creerMoteurTchad(lire: LecteurParametres): MoteurFiscal {
  const n = lire.nombre;

  function cotisations(date: string): TauxCotisation[] {
    return [
      { code: "CNPS", libelle: "Cotisations CNPS (toutes branches)", organisme: "CNPS", tauxSalarial: n("CNSS_SALARIALE", date), tauxPatronal: n("CNSS_PATRONALE", date), principale: true },
    ];
  }

  return {
    pays: lire.pays,
    administrationFiscale: { nom: "Direction générale des impôts", sigle: "DGI" },
    impots: [
      { code: "TVA", libelle: "Taxe sur la valeur ajoutée et centimes additionnels", reference: "CGI Tchad 2026 art. 238 ; art. 14 LF 2024" },
      { code: "IS", libelle: "Impôt sur les sociétés", reference: "CGI Tchad 2026 art. 143, 144, 149 à 152" },
      { code: "IRPP", libelle: "Impôt sur le revenu des personnes physiques (salaires)", reference: "CGI Tchad 2026 art. 1, 44 à 48, 847" },
      { code: "TF", libelle: "Taxe forfaitaire due par les employeurs", reference: "CGI Tchad 2026 art. 180 à 190" },
      { code: "TA", libelle: "Taxe d'apprentissage et de formation professionnelle", reference: "CGI Tchad 2026 art. 171 à 178" },
    ],

    tva(e) {
      const date = e.dateEffet ?? aujourdhui();
      // Les centimes additionnels (10 % du principal) s'ajoutent à chaque taux : 19,25 % et 9,9 %.
      const majoration = 1 + n("CENTIMES_ADDITIONNELS_TAUX", date);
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
      return {
        synthese,
        detail: { ...synthese, tauxPrincipal: pct(n("TVA_TAUX_NORMAL", date)), tauxReduit: pct(tauxReduit), centimesAdditionnels: pct(n("CENTIMES_ADDITIONNELS_TAUX", date)) },
      };
    },

    impotSocietes(e) {
      const date = e.dateEffet ?? aujourdhui();
      const resultatComptable = e.totalProduits - e.totalCharges;
      const resultatFiscal = Math.max(0, resultatComptable + (e.reintegrationsFiscales ?? 0) - (e.deductionsFiscales ?? 0));
      // Art. 143 : la fraction inférieure à 20 000 F est négligée.
      const pas = n("IS_ARRONDI_BASE", date);
      const baseImposable = Math.floor(resultatFiscal / pas) * pas;
      const tauxIs = n(e.activite === "INDUSTRIE" ? "IS_TAUX_REDUIT" : "IS_TAUX", date);
      const isTheorique = Math.round(baseImposable * tauxIs);
      // Art. 151 et 152 : minimum fiscal de 2 % du chiffre d'affaires, payé chaque mois, imputé sur l'IS.
      const minimum = Math.round(Math.max(0, e.totalProduits) * n("IMPOT_MINIMUM_TAUX", date));
      const nombreAcomptes = n("IMPOT_MINIMUM_NOMBRE_ACOMPTES", date);
      const acompte = Math.round(minimum / nombreAcomptes);
      const impotRetenu: "IS" | "MINIMUM" = isTheorique > minimum ? "IS" : "MINIMUM";
      return {
        synthese: {
          resultatComptable,
          resultatFiscal,
          tauxIs: pct(tauxIs),
          isTheorique,
          minimum: { code: "MF", libelle: "Minimum fiscal", montant: minimum },
          impotRetenu,
          impotExigible: Math.max(isTheorique, minimum),
          acomptes: Array.from({ length: nombreAcomptes }, () => acompte),
          accessoires: [],
        },
        detail: { baseImposable, acomptes: "minimum fiscal versé avant le 15 du mois suivant ; réparti ici en douzièmes égaux" },
      };
    },

    paie(e: EntreePaie) {
      const date = e.dateEffet ?? aujourdhui();
      const remuneration = e.salaireBrut + (e.avantagesEnNature ?? 0);
      if (!(remuneration >= 0)) throw new ParametreIndisponible("Rémunération invalide");
      const assiette = Math.min(remuneration, n("CNSS_PLAFOND", date));
      const cotisationsLignes: LigneCotisation[] = cotisations(date).map(({ principale: _p, ...t }) => ({
        ...t,
        montantSalarial: Math.round(assiette * t.tauxSalarial),
        montantPatronal: Math.round(assiette * t.tauxPatronal),
      }));
      const totalRetenueSalariale = cotisationsLignes.reduce((s, l) => s + l.montantSalarial, 0);
      const totalChargePatronale = cotisationsLignes.reduce((s, l) => s + l.montantPatronal, 0);

      // Art. 46 et 47 : rémunération et avantages, moins les retenues sociales obligatoires ;
      // barème annuel de l'art. 1, sans abattement ni quotient familial.
      const revenuAnnuel = Math.max(0, remuneration - totalRetenueSalariale) * 12;
      const impotAnnuel = appliquerBaremeProgressif(lire.bareme("IRPP_BAREME_ANNUEL", date), revenuAnnuel);
      const irpp = Math.round(impotAnnuel / 12);

      const impots: LigneImpotSalaire[] = [{ code: "IRPP", libelle: "IRPP sur salaires", base: Math.round(revenuAnnuel / 12), montant: irpp }];
      const employeur: LigneImpotSalaire[] = e.exonereTaxePatronale
        ? []
        : [
            { code: "TF", libelle: "Taxe forfaitaire", base: remuneration, montant: Math.round(remuneration * n("TAXE_FORFAITAIRE_TAUX", date)) },
            { code: "TA", libelle: "Taxe d'apprentissage", base: remuneration, montant: aLaDizaine(remuneration * n("TAXE_APPRENTISSAGE_TAUX", date)) },
          ];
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
