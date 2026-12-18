/**
 * Moteur fiscal de la Côte d'Ivoire : EN PRÉPARATION.
 *
 * Écrit d'après le CGI 2026 (cgici.com, lien donné par la DGI), l'annexe fiscale
 * 2026 (loi n° 2025-987, sans changement sur ces taux) et le document
 * « Recouvrement » de la CNPS (2021). Ses paramètres ne sont pas validés : il
 * n'est pas dans MOTEURS et aucune route ne l'appelle.
 *
 * Régime visé : bénéfice réel normal (IMF de l'art. 39). Le réel simplifié
 * (art. 53), la TEE et l'impôt des microentreprises ne sont pas traités.
 */

import { ParametreIndisponible, appliquerBaremeProgressif, type LecteurParametres } from "@/lib/pays/parametres";
import type { LigneCotisation, LigneImpotSalaire, MoteurFiscal, TauxCotisation } from "../moteur";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const pct = (x: number) => Math.round(x * 100 * 1e6) / 1e6;

export type SituationFamiliale = "CELIBATAIRE" | "DIVORCE" | "VEUF" | "MARIE";

/**
 * Nombre de parts pour la RICF (CGI art. 120-2) :
 * - célibataire, divorcé ou veuf sans enfant : 1 ; marié sans enfant : 2 ;
 * - célibataire ou divorcé avec enfants : 1,5 + 0,5 par enfant ;
 * - marié ou veuf avec enfants : 2 + 0,5 par enfant ;
 * - un enfant infirme compte 1 au lieu de 0,5 ; 5 parts au plus.
 * Les cas particuliers de l'art. 120-3 (1,5 part) se saisissent directement en nombre de parts.
 */
export function partsCoteDIvoire(situation: SituationFamiliale, enfants: number, enfantsInfirmes = 0, partsMax = 5): number {
  if (enfants < 0 || enfantsInfirmes < 0 || enfantsInfirmes > enfants) throw new RangeError("nombre d'enfants invalide");
  const avecEnfants = enfants > 0;
  const base = situation === "MARIE" ? 2 : situation === "VEUF" && avecEnfants ? 2 : avecEnfants ? 1.5 : 1;
  return Math.min(partsMax, base + 0.5 * (enfants - enfantsInfirmes) + enfantsInfirmes);
}

export function creerMoteurCoteDIvoire(lire: LecteurParametres): MoteurFiscal {
  const n = lire.nombre;

  function cotisations(date: string, tauxAccidentTravail?: number): TauxCotisation[] {
    const lignes: TauxCotisation[] = [
      { code: "CNPS_RETRAITE", libelle: "Assurance vieillesse (retraite)", organisme: "CNPS", tauxSalarial: n("CNPS_RETRAITE_SALARIALE", date), tauxPatronal: n("CNPS_RETRAITE_PATRONALE", date), principale: true },
      { code: "CNPS_PF", libelle: "Prestations familiales", organisme: "CNPS", tauxSalarial: 0, tauxPatronal: n("CNPS_PRESTATIONS_FAMILIALES", date), principale: false },
      { code: "CNPS_AM", libelle: "Assurance maternité", organisme: "CNPS", tauxSalarial: 0, tauxPatronal: n("CNPS_MATERNITE", date), principale: false },
    ];
    if (tauxAccidentTravail !== undefined) {
      const min = n("CNPS_ACCIDENT_TRAVAIL_MIN", date);
      const max = n("CNPS_ACCIDENT_TRAVAIL_MAX", date);
      if (!(tauxAccidentTravail >= min && tauxAccidentTravail <= max)) {
        throw new ParametreIndisponible(`Taux d'accident du travail hors de la plage CNPS (${pct(min)} % à ${pct(max)} %)`);
      }
      lignes.push({ code: "CNPS_AT", libelle: "Accidents du travail et maladies professionnelles", organisme: "CNPS", tauxSalarial: 0, tauxPatronal: tauxAccidentTravail, principale: false });
    }
    return lignes;
  }

  return {
    pays: lire.pays,
    administrationFiscale: { nom: "Direction générale des Impôts", sigle: "DGI" },
    impots: [
      { code: "TVA", libelle: "Taxe sur la valeur ajoutée", reference: "CGI Côte d'Ivoire art. 359" },
      { code: "BIC", libelle: "Impôt sur les bénéfices industriels et commerciaux", reference: "CGI Côte d'Ivoire art. 51" },
      { code: "IMF", libelle: "Impôt minimum forfaitaire", reference: "CGI Côte d'Ivoire art. 39" },
      { code: "ITS", libelle: "Impôt sur les traitements et salaires", reference: "CGI Côte d'Ivoire art. 115 à 120" },
      { code: "CONTRIBUTION_EMPLOYEURS", libelle: "Contribution à la charge des employeurs", reference: "CGI Côte d'Ivoire art. 134 à 146" },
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
      const activite = e.activite ?? "GENERAL";
      if (e.chiffreAffairesTtc === undefined) {
        throw new ParametreIndisponible("Côte d'Ivoire : l'IMF se calcule sur le chiffre d'affaires TTC (CGI art. 39), absent du calcul");
      }

      const resultatComptable = e.totalProduits - e.totalCharges;
      const resultatFiscal = Math.max(0, resultatComptable + (e.reintegrationsFiscales ?? 0) - (e.deductionsFiscales ?? 0));
      // CGI art. 51 : bénéfice arrondi à la centaine de francs inférieure.
      const baseImposable = Math.floor(resultatFiscal / 100) * 100;
      const tauxIs = activite === "TELECOMS_TIC" || activite === "JEUX_HASARD" ? n("IS_TAUX_MAJORE", date) : n("IS_TAUX", date);
      const isTheorique = Math.round(baseImposable * tauxIs);

      // CGI art. 39-1 : IMF = taux × CA TTC, entre le minimum et le maximum de perception.
      const tauxImf =
        activite === "PETROLE_EAU_ELECTRICITE" || activite === "STATION_SERVICE_GAZ"
          ? n("IMPOT_MINIMUM_TAUX_PETROLE_EAU_ELECTRICITE", date)
          : activite === "BANQUE_ASSURANCE"
            ? n("IMPOT_MINIMUM_TAUX_BANQUE_ASSURANCE", date)
            : n("IMPOT_MINIMUM_TAUX", date);
      const minimumPerception = activite === "STATION_SERVICE_GAZ" ? n("IMPOT_MINIMUM_PLANCHER_STATIONS_GAZ", date) : n("IMPOT_MINIMUM_PLANCHER", date);
      const imf = Math.min(n("IMPOT_MINIMUM_PLAFOND", date), Math.max(minimumPerception, Math.round(Math.max(0, e.chiffreAffairesTtc) * tauxImf)));

      const impotRetenu: "IS" | "MINIMUM" = isTheorique >= imf ? "IS" : "MINIMUM";
      const impotExigible = Math.max(isTheorique, imf);
      // CGI art. 52 : paiement en trois fractions égales (15 avril, 15 juin, 15 septembre).
      const fraction = Math.floor(impotExigible / 3);
      const acomptes = [fraction, fraction, impotExigible - 2 * fraction];

      return {
        synthese: {
          resultatComptable,
          resultatFiscal,
          tauxIs: pct(tauxIs),
          isTheorique,
          minimum: { code: "IMF", libelle: "Impôt minimum forfaitaire", montant: imf },
          impotRetenu,
          impotExigible,
          acomptes,
          accessoires: [],
        },
        detail: { activite, baseImposable, chiffreAffairesTtc: e.chiffreAffairesTtc, tauxImf: pct(tauxImf), minimumPerception },
      };
    },

    paie(e) {
      const date = e.dateEffet ?? aujourdhui();
      if (e.tauxRisquesProfessionnels === undefined) {
        throw new ParametreIndisponible("Côte d'Ivoire : le taux d'accident du travail de l'entreprise (2 à 5 %, fixé par la CNPS) est nécessaire");
      }
      const parts = e.nombreParts ?? 1;
      const partsMax = n("RICF_PARTS_MAX", date);
      if (!(parts >= 1 && parts <= partsMax && Number.isInteger(parts * 2))) {
        throw new ParametreIndisponible(`Nombre de parts invalide : de 1 à ${partsMax}, par demi-part`);
      }

      // CGI art. 118-119 et CNPS : avantages en nature compris.
      const remuneration = e.salaireBrut + (e.avantagesEnNature ?? 0);
      const plancher = n("CNPS_PLANCHER", date);
      const assietteCnps = Math.max(remuneration, plancher);
      const baseRetraite = Math.min(assietteCnps, n("CNPS_RETRAITE_PLAFOND", date));
      const basePfAt = Math.min(assietteCnps, n("CNPS_PF_AT_PLAFOND", date));

      const cotisationsLignes: LigneCotisation[] = cotisations(date, e.tauxRisquesProfessionnels).map(({ principale: _p, ...t }) => {
        const base = t.code === "CNPS_RETRAITE" ? baseRetraite : basePfAt;
        return { ...t, montantSalarial: Math.round(base * t.tauxSalarial), montantPatronal: Math.round(base * t.tauxPatronal) };
      });
      const totalRetenueSalariale = cotisationsLignes.reduce((s, l) => s + l.montantSalarial, 0);
      const totalChargePatronale = cotisationsLignes.reduce((s, l) => s + l.montantPatronal, 0);

      // ITS (art. 119 à 120) : barème sur le brut, sans déduction des cotisations, moins la RICF.
      const impotBrut = Math.round(appliquerBaremeProgressif(lire.bareme("ITS_BAREME_MENSUEL", date), remuneration));
      const ricf = Math.round((parts - 1) * 2 * n("RICF_PAR_DEMI_PART", date));
      const its = Math.max(0, impotBrut - ricf);
      const impots: LigneImpotSalaire[] = [{ code: "ITS", libelle: "Impôt sur les traitements et salaires", base: remuneration, montant: its }];

      // Contribution à la charge des employeurs (art. 134 et 146), même base que l'ITS.
      const employeur: LigneImpotSalaire[] = [];
      if (e.personnelExpatrie) {
        employeur.push({ code: "CE", libelle: "Contribution employeur (personnel expatrié)", base: remuneration, montant: Math.round(remuneration * n("CONTRIBUTION_EMPLOYEUR_EXPATRIE_TAUX", date)) });
      }
      if (!e.exonereTaxePatronale) {
        employeur.push({ code: "CN", libelle: "Contribution nationale", base: remuneration, montant: Math.round(remuneration * n("CONTRIBUTION_NATIONALE_TAUX", date)) });
      }
      employeur.push(
        { code: "TA", libelle: "Taxe d'apprentissage", base: remuneration, montant: Math.round(remuneration * n("TAXE_APPRENTISSAGE_TAUX", date)) },
        { code: "FPC", libelle: "Taxe additionnelle pour la formation professionnelle continue", base: remuneration, montant: Math.round(remuneration * n("TAXE_FPC_TAUX", date)) },
      );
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
      return { synthese, detail: { remuneration, assietteCnps, baseRetraite, basePfAt, parts, impotBrut, ricf, its } };
    },

    cotisationsSociales(dateEffet, entreprise) {
      return cotisations(dateEffet ?? aujourdhui(), entreprise?.tauxRisquesProfessionnels);
    },
  };
}
