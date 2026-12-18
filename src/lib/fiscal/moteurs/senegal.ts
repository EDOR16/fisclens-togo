/**
 * Moteur fiscal du Sénégal : EN PRÉPARATION.
 *
 * Écrit d'après le CGI (loi n° 2012-31) annoté à jour d'octobre 2025, l'art. 28 de
 * la LFR 2026 (IMF, mise en vigueur par décret le 19/11/2026) et le tableau des
 * cotisations du CLEISS au 01/01/2026. Ses paramètres ne sont pas validés : il
 * n'est pas dans MOTEURS et aucune route ne l'appelle.
 *
 * Non traités : IPM (assurance maladie, taux propre à chaque institution), régimes
 * de la CGU et du réel simplifié, nouveau CGI (adopté en Conseil des ministres le
 * 10/12/2026, pas encore voté).
 */

import { ParametreIndisponible, appliquerBaremeProgressif, valeurTranche, type LecteurParametres } from "@/lib/pays/parametres";
import type { LigneCotisation, LigneImpotSalaire, MoteurFiscal, TauxCotisation } from "../moteur";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const pct = (x: number) => Math.round(x * 100 * 1e6) / 1e6;

export type SituationFamilialeSenegal = "CELIBATAIRE" | "DIVORCE" | "VEUF" | "MARIE";

/**
 * Nombre de parts (CGI art. 174-2 à 174-4) :
 * - célibataire, divorcé ou veuf sans enfant : 1 ; marié sans enfant : 1,5 ;
 * - célibataire ou divorcé : 1 + 0,5 par enfant ; marié ou veuf avec enfants : 1,5 + 0,5 par enfant ;
 * - + 0,5 si un seul des conjoints a des revenus imposables ; 5 parts au plus.
 * Les cas de l'art. 175 (1,5 part) et la limite de 1,5 part des non-résidents (art. 176)
 * se saisissent directement en nombre de parts.
 */
export function partsSenegal(situation: SituationFamilialeSenegal, enfants: number, conjointSansRevenu = false, partsMax = 5): number {
  if (!(enfants >= 0) || !Number.isInteger(enfants)) throw new RangeError("nombre d'enfants invalide");
  const marie = situation === "MARIE";
  const base = marie || (situation === "VEUF" && enfants > 0) ? 1.5 : 1;
  return Math.min(partsMax, base + 0.5 * enfants + (marie && conjointSansRevenu ? 0.5 : 0));
}

export function creerMoteurSenegal(lire: LecteurParametres): MoteurFiscal {
  const n = lire.nombre;

  function cotisations(date: string, regimeCadre: boolean, tauxAccidentTravail?: number): TauxCotisation[] {
    const lignes: TauxCotisation[] = [
      { code: "IPRES_RG", libelle: "Retraite, régime général", organisme: "IPRES", tauxSalarial: n("IPRES_GENERAL_SALARIALE", date), tauxPatronal: n("IPRES_GENERAL_PATRONALE", date), principale: true },
    ];
    if (regimeCadre) {
      lignes.push({ code: "IPRES_RCC", libelle: "Retraite complémentaire des cadres", organisme: "IPRES", tauxSalarial: n("IPRES_CADRES_SALARIALE", date), tauxPatronal: n("IPRES_CADRES_PATRONALE", date), principale: false });
    }
    lignes.push({ code: "CSS_PF", libelle: "Prestations familiales", organisme: "CSS", tauxSalarial: 0, tauxPatronal: n("CSS_PRESTATIONS_FAMILIALES", date), principale: false });
    if (tauxAccidentTravail !== undefined) {
      const min = n("CSS_ACCIDENT_TRAVAIL_MIN", date);
      const max = n("CSS_ACCIDENT_TRAVAIL_MAX", date);
      if (!(tauxAccidentTravail >= min && tauxAccidentTravail <= max)) {
        throw new ParametreIndisponible(`Taux d'accident du travail hors de la plage CSS (${pct(min)} % à ${pct(max)} %)`);
      }
      lignes.push({ code: "CSS_AT", libelle: "Accidents du travail et maladies professionnelles", organisme: "CSS", tauxSalarial: 0, tauxPatronal: tauxAccidentTravail, principale: false });
    }
    return lignes;
  }

  /** IMF (art. 40) : bornes uniques jusqu'au 18/11/2026, puis selon le service de rattachement. */
  function bornesImf(date: string, service?: "GRANDES_ENTREPRISES" | "MOYENNES_ENTREPRISES" | "AUTRES"): { plancher: number; plafond: number } {
    try {
      return { plancher: 0, plafond: n("IMPOT_MINIMUM_PLAFOND", date) };
    } catch (err) {
      if (!(err instanceof ParametreIndisponible)) throw err;
    }
    if (!service) {
      throw new ParametreIndisponible("Sénégal : les bornes de l'IMF dépendent du service de rattachement (grandes entreprises, moyennes entreprises, autres)");
    }
    return {
      plancher: n(`IMPOT_MINIMUM_PLANCHER_${service}`, date),
      plafond: n(`IMPOT_MINIMUM_PLAFOND_${service}`, date),
    };
  }

  return {
    pays: lire.pays,
    administrationFiscale: { nom: "Direction générale des Impôts et des Domaines", sigle: "DGID" },
    impots: [
      { code: "TVA", libelle: "Taxe sur la valeur ajoutée", reference: "CGI Sénégal art. 369" },
      { code: "IS", libelle: "Impôt sur les sociétés", reference: "CGI Sénégal art. 36" },
      { code: "IMF", libelle: "Impôt minimum forfaitaire", reference: "CGI Sénégal art. 38 à 40" },
      { code: "IR", libelle: "Impôt sur le revenu (traitements et salaires)", reference: "CGI Sénégal art. 164 à 182" },
      { code: "TRIMF", libelle: "Taxe représentative de l'impôt du minimum fiscal", reference: "CGI Sénégal art. 275 à 282" },
      { code: "CFCE", libelle: "Contribution forfaitaire à la charge des employeurs", reference: "CGI Sénégal art. 263 à 269" },
    ],

    tva(e) {
      const date = e.dateEffet ?? aujourdhui();
      const tauxNormal = n("TVA_TAUX_NORMAL", date);
      const tauxReduit = n("TVA_TAUX_REDUIT", date);
      const tvaCollectee = Math.round(e.ventesTaxablesHt * tauxNormal) + Math.round((e.ventesTauxReduitHt ?? 0) * tauxReduit);
      const tvaDeductibleTotale = Math.round(e.tvaDeductibleImmobilisations) + Math.round(e.tvaDeductibleBiensServices);
      // CGI : prorata « arrondi à l'excès à la deuxième décimale ».
      const prorataApplique = e.prorataDeductionPct === undefined ? 100 : Math.ceil(Math.round(e.prorataDeductionPct * 1e6) / 1e4) / 100;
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
      // Art. 36 : fraction inférieure à mille francs négligée.
      const baseImposable = Math.floor(resultatFiscal / 1000) * 1000;
      const tauxIs = n("IS_TAUX", date);
      const isTheorique = Math.round(baseImposable * tauxIs);

      const { plancher, plafond } = bornesImf(date, e.serviceFiscal);
      const imf = Math.min(plafond, Math.max(plancher, Math.round(Math.max(0, e.chiffreAffairesHt) * n("IMPOT_MINIMUM_TAUX", date))));

      const impotRetenu: "IS" | "MINIMUM" = isTheorique >= imf ? "IS" : "MINIMUM";
      const impotExigible = Math.max(isTheorique, imf);
      // Art. 214 : deux acomptes l'année suivante, chacun du tiers de cet impôt, arrondi à la centaine inférieure.
      const acompte = Math.floor(impotExigible / 3 / 100) * 100;

      return {
        synthese: {
          resultatComptable,
          resultatFiscal,
          tauxIs: pct(tauxIs),
          isTheorique,
          minimum: { code: "IMF", libelle: "Impôt minimum forfaitaire", montant: imf },
          impotRetenu,
          impotExigible,
          acomptes: [acompte, acompte],
          accessoires: [],
        },
        detail: { baseImposable, chiffreAffairesHt: e.chiffreAffairesHt, plancherImf: plancher, plafondImf: plafond, acomptes: "acomptes de l'année suivante (15 février et 30 avril), le premier au moins égal à l'IMF" },
      };
    },

    paie(e) {
      const date = e.dateEffet ?? aujourdhui();
      if (e.tauxRisquesProfessionnels === undefined) {
        throw new ParametreIndisponible("Sénégal : le taux d'accident du travail de l'entreprise (1, 3 ou 5 %, fixé par la CSS) est nécessaire");
      }
      const parts = e.nombreParts ?? 1;
      const partsMax = n("IR_PARTS_MAX", date);
      if (!(parts >= 1 && parts <= partsMax && Number.isInteger(parts * 2))) {
        throw new ParametreIndisponible(`Nombre de parts invalide : de 1 à ${partsMax}, par demi-part`);
      }

      const remuneration = e.salaireBrut + (e.avantagesEnNature ?? 0);
      const plafondRg = n("IPRES_GENERAL_PLAFOND", date);
      const plafondCss = n("CSS_PLAFOND", date);
      const plafondCadres = n("IPRES_CADRES_PLAFOND", date);
      const base = (code: string) =>
        code === "IPRES_RG" ? Math.min(remuneration, plafondRg)
        : code === "IPRES_RCC" ? Math.max(0, Math.min(remuneration, plafondCadres) - plafondRg)
        : Math.min(remuneration, plafondCss);

      const cotisationsLignes: LigneCotisation[] = cotisations(date, e.regimeCadre ?? false, e.tauxRisquesProfessionnels).map(({ principale: _p, ...t }) => ({
        ...t,
        montantSalarial: Math.round(base(t.code) * t.tauxSalarial),
        montantPatronal: Math.round(base(t.code) * t.tauxPatronal),
      }));
      const totalRetenueSalariale = cotisationsLignes.reduce((s, l) => s + l.montantSalarial, 0);
      const totalChargePatronale = cotisationsLignes.reduce((s, l) => s + l.montantPatronal, 0);

      // IR (art. 168, 173, 174) : calculé sur l'année, puis ramené au mois.
      const brutAnnuel = remuneration * 12;
      const abattement = Math.min(brutAnnuel * n("IR_ABATTEMENT_TAUX", date), n("IR_ABATTEMENT_PLAFOND_ANNUEL", date));
      const revenuImposable = Math.floor((brutAnnuel - abattement + 1e-6) / 1000) * 1000;
      const impotBrut = appliquerBaremeProgressif(lire.bareme("IR_BAREME_ANNUEL", date), revenuImposable);
      const reductionCalculee = impotBrut * valeurTranche(lire.bareme("IR_REDUCTION_FAMILLE_TAUX", date), parts);
      const reduction = Math.min(
        impotBrut,
        Math.max(valeurTranche(lire.bareme("IR_REDUCTION_FAMILLE_MINIMUM", date), parts), Math.min(reductionCalculee, valeurTranche(lire.bareme("IR_REDUCTION_FAMILLE_MAXIMUM", date), parts))),
      );
      const irAnnuel = Math.min(impotBrut - reduction, revenuImposable * n("IR_PLAFOND_TAUX", date));
      const ir = Math.round(irAnnuel / 12);

      // TRIMF (art. 276 et 282) : tarif annuel selon le revenu brut, dû aussi pour le conjoint sans revenus.
      const trimfAnnuel = valeurTranche(lire.bareme("TRIMF_BAREME_ANNUEL", date), brutAnnuel) * (e.conjointSansRevenu ? 2 : 1);
      const trimf = Math.round(trimfAnnuel / 12);

      const impots: LigneImpotSalaire[] = [
        { code: "IR", libelle: "Impôt sur le revenu", base: Math.round(revenuImposable / 12), montant: ir },
        { code: "TRIMF", libelle: "Taxe représentative de l'impôt du minimum fiscal", base: remuneration, montant: trimf },
      ];
      const employeur: LigneImpotSalaire[] = e.exonereTaxePatronale
        ? []
        : [{ code: "CFCE", libelle: "Contribution forfaitaire à la charge des employeurs", base: remuneration, montant: Math.round(remuneration * n("CFCE_TAUX", date)) }];
      const totalImpotsEmployeur = employeur.reduce((s, l) => s + l.montant, 0);

      const synthese = {
        salaireBrut: e.salaireBrut,
        cotisations: cotisationsLignes,
        impots,
        totalRetenueSalariale,
        totalImpotsSalarie: ir + trimf,
        totalChargePatronale,
        impotsEmployeur: employeur,
        totalImpotsEmployeur,
        coutTotalEmployeur: remuneration + totalChargePatronale + totalImpotsEmployeur,
        netAPayer: e.salaireBrut - totalRetenueSalariale - ir - trimf,
      };
      return { synthese, detail: { remuneration, brutAnnuel, abattement, revenuImposable, impotBrut, reduction, irAnnuel, trimfAnnuel, parts } };
    },

    cotisationsSociales(dateEffet, entreprise) {
      return cotisations(dateEffet ?? aujourdhui(), false, entreprise?.tauxRisquesProfessionnels);
    },
  };
}
