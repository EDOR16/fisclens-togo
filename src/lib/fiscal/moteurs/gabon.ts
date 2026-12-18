/**
 * Moteur fiscal du Gabon : EN PRÉPARATION.
 *
 * Écrit d'après le CGI 2025 publié par la DGI (dgi.ga), vérifié contre la loi de
 * finances 2026 et la loi de finances rectificative du 17/07/2026, et le tableau des
 * cotisations du CLEISS au 01/01/2026. Ses paramètres ne sont pas validés : il n'est
 * pas dans MOTEURS et aucune route ne l'appelle.
 *
 * Non traités : IS à 35 % du pétrole et des mines, TVA à 5 % et 3 %, contribution
 * spéciale de solidarité, exonération d'IMF des entreprises nouvelles, valorisation des
 * avantages en nature (art. 93), déduction pour l'acquisition de la résidence principale,
 * exonération de TCS des primes (4 000 000 par an), parts des art. 171 (1,5 part, enfant
 * infirme).
 */

import { ParametreIndisponible, appliquerBaremeProgressif, type LecteurParametres } from "@/lib/pays/parametres";
import type { EntreePaie, LigneCotisation, LigneImpotSalaire, MoteurFiscal, TauxCotisation } from "../moteur";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const pct = (x: number) => Math.round(x * 100 * 1e6) / 1e6;
const auMillierInferieur = (x: number) => Math.floor((x + 1e-6) / 1000) * 1000; // 1e-6 : absorbe les erreurs des flottants (1 455 000 × 0,7 = 1 018 499,999…)

export function creerMoteurGabon(lire: LecteurParametres): MoteurFiscal {
  const n = lire.nombre;

  function cotisations(date: string): TauxCotisation[] {
    return [
      { code: "CNSS_PENSION", libelle: "Pensions de vieillesse, invalidité, décès", organisme: "CNSS", tauxSalarial: n("CNSS_PENSION_SALARIALE", date), tauxPatronal: n("CNSS_PENSION_PATRONALE", date), principale: true },
      { code: "CNSS_PF", libelle: "Prestations familiales", organisme: "CNSS", tauxSalarial: 0, tauxPatronal: n("CNSS_PRESTATIONS_FAMILIALES", date), principale: false },
      { code: "CNSS_AT", libelle: "Accidents du travail et maladies professionnelles", organisme: "CNSS", tauxSalarial: 0, tauxPatronal: n("CNSS_ACCIDENT_TRAVAIL", date), principale: false },
      { code: "CNAMGS", libelle: "Assurance maladie", organisme: "CNAMGS", tauxSalarial: n("CNAMGS_SALARIALE", date), tauxPatronal: n("CNAMGS_PATRONALE", date), principale: false },
    ];
  }

  /** Art. 170 : 1 part (2 si marié), plus une demi-part par enfant, la première entière pour un parent seul. */
  function nombreDeParts(e: EntreePaie, date: string): number {
    if (e.nombreParts !== undefined) {
      if (!(e.nombreParts >= 1)) throw new ParametreIndisponible("Nombre de parts invalide");
      return e.nombreParts;
    }
    const enfants = e.nombreChargesFamille ?? 0;
    if (!(enfants >= 0 && Number.isInteger(enfants))) throw new ParametreIndisponible("Nombre d'enfants à charge invalide");
    const retenus = Math.min(enfants, n("IRPP_ENFANTS_MAX", date));
    if (e.marie) return 2 + retenus / 2;
    return retenus === 0 ? 1 : 2 + (retenus - 1) / 2;
  }

  return {
    pays: lire.pays,
    administrationFiscale: { nom: "Direction générale des Impôts", sigle: "DGI" },
    impots: [
      { code: "TVA", libelle: "Taxe sur la valeur ajoutée", reference: "CGI Gabon art. 221" },
      { code: "IS", libelle: "Impôt sur les sociétés", reference: "CGI Gabon art. 16 à 26" },
      { code: "IRPP", libelle: "Impôt sur le revenu des personnes physiques (salaires)", reference: "CGI Gabon art. 92 à 96, 168 à 174" },
      { code: "TCS", libelle: "Taxe complémentaire sur les traitements et salaires", reference: "CGI Gabon art. 346 à 351" },
      { code: "FNH", libelle: "Prélèvement pour le Fonds national de l'habitat", reference: "CGI Gabon art. 401 à 404" },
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
      const baseImposable = auMillierInferieur(resultatFiscal);
      const tauxIs = n("IS_TAUX", date);
      const isTheorique = Math.round(baseImposable * tauxIs);
      // Art. 24 et 25 : 1 % du CA global arrondi au millier, et au moins 500 000 (minimum de perception).
      const minimum = Math.max(Math.round(auMillierInferieur(Math.max(0, e.chiffreAffairesHt)) * n("IMPOT_MINIMUM_TAUX", date)), n("IMPOT_MINIMUM_PLANCHER_PERCEPTION", date));
      const impotRetenu: "IS" | "MINIMUM" = isTheorique >= minimum ? "IS" : "MINIMUM";
      const impotExigible = Math.max(isTheorique, minimum);
      // Art. 21 : deux acomptes l'année suivante (30 novembre et 30 janvier), le quart puis le tiers de cet impôt.
      const acomptes = [Math.round(impotExigible * n("IS_ACOMPTE_PREMIER_FRACTION", date)), Math.round(impotExigible / n("IS_ACOMPTE_SECOND_DIVISEUR", date))];
      return {
        synthese: {
          resultatComptable,
          resultatFiscal,
          tauxIs: pct(tauxIs),
          isTheorique,
          minimum: { code: "IMF", libelle: "Impôt minimum forfaitaire", montant: minimum },
          impotRetenu,
          impotExigible,
          acomptes,
          accessoires: [],
        },
        detail: { baseImposable, acomptes: "acomptes de l'année suivante, avant le 30 novembre et le 30 janvier" },
      };
    },

    paie(e) {
      const date = e.dateEffet ?? aujourdhui();
      const remuneration = e.salaireBrut + (e.avantagesEnNature ?? 0);
      if (!(remuneration >= 0)) throw new ParametreIndisponible("Rémunération invalide");
      const parts = nombreDeParts(e, date);
      const plafondCnss = n("CNSS_PLAFOND", date);
      const plafondCnamgs = n("CNAMGS_PLAFOND", date);
      const cotisationsLignes: LigneCotisation[] = cotisations(date).map(({ principale: _p, ...t }) => {
        const assiette = Math.min(remuneration, t.organisme === "CNAMGS" ? plafondCnamgs : plafondCnss);
        return { ...t, montantSalarial: Math.round(assiette * t.tauxSalarial), montantPatronal: Math.round(assiette * t.tauxPatronal) };
      });
      const totalRetenueSalariale = cotisationsLignes.reduce((s, l) => s + l.montantSalarial, 0);
      const totalChargePatronale = cotisationsLignes.reduce((s, l) => s + l.montantPatronal, 0);

      // Art. 92 et 347 à 351 : revenu net des cotisations ; TCS de 5 % au-delà de 150 000, déductible de l'IRPP.
      const revenuNet = remuneration - totalRetenueSalariale;
      const tcs = Math.round(Math.max(0, revenuNet - n("TCS_FRANCHISE_MENSUELLE", date)) * n("TCS_TAUX", date));
      // Art. 94, 168 et 174 : 20 % de frais professionnels plafonnés, revenu annuel arrondi au millier, quotient familial.
      const apresTcs = revenuNet - tcs;
      const fraisPro = Math.min(apresTcs * n("ITS_ABATTEMENT_FRAIS_PRO", date), n("IRPP_FRAIS_PRO_PLAFOND_ANNUEL", date) / 12);
      const revenuAnnuel = auMillierInferieur(Math.max(0, (apresTcs - fraisPro) * 12));
      const impotAnnuel = appliquerBaremeProgressif(lire.bareme("ITS_BAREME_ANNUEL", date), revenuAnnuel / parts) * parts;
      const irpp = Math.round(impotAnnuel / 12);

      const impots: LigneImpotSalaire[] = [
        { code: "IRPP", libelle: "Impôt sur le revenu des personnes physiques", base: Math.round(revenuAnnuel / 12), montant: irpp },
        { code: "TCS", libelle: "Taxe complémentaire sur les salaires", base: revenuNet, montant: tcs },
      ];
      const totalImpotsSalarie = irpp + tcs;
      // Art. 401 à 403 : FNH sur les salaires dans la limite du plafond CNSS (2 %, puis 3 % depuis la LFR 2026).
      const baseFnh = Math.min(remuneration, plafondCnss);
      const employeur: LigneImpotSalaire[] = e.exonereTaxePatronale
        ? []
        : [{ code: "FNH", libelle: "Fonds national de l'habitat", base: baseFnh, montant: Math.round(baseFnh * n("FNH_TAUX", date)) }];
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
      return { synthese, detail: { remuneration, parts, revenuNet, fraisPro, revenuAnnuel } };
    },

    cotisationsSociales(dateEffet) {
      return cotisations(dateEffet ?? aujourdhui());
    },
  };
}
