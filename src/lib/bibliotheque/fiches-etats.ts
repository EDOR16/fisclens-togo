import { PAYS_OHADA } from "@/lib/pays/registre";
import { PARAMETRES_BIBLIOTHEQUE } from "@/lib/bibliotheque/regles-hors-zone";
import { NOMS_ANGLAIS } from "@/lib/bibliotheque/noms-anglais";
import { codesDuPays } from "@/lib/bibliotheque/textes-articles";
import { inventaireDuPays } from "@/lib/bibliotheque/inventaire-impots";
import { tauxDuPays } from "@/lib/bibliotheque/taux-impots";
import type { FicheEtat } from "@/components/bibliotheque/annuaire-etats";

function taux(pays: string, cle: "TVA_TAUX_NORMAL" | "IS_TAUX", date: string, langue: "fr" | "en"): string {
  const p = PARAMETRES_BIBLIOTHEQUE.find((x) => x.pays === pays && x.cle === cle && x.debut <= date && (x.fin === null || x.fin >= date));
  if (!p || typeof p.valeur !== "number") return "—";
  const v = (p.valeur * 100).toLocaleString(langue === "fr" ? "fr-FR" : "en-GB", { maximumFractionDigits: 2 });
  return langue === "fr" ? `${v} %` : `${v}%`;
}

/** Résumé de chaque État pour l'annuaire de la bibliothèque (page d'accueil). */
export function fichesEtats(langue: "fr" | "en", date: string): FicheEtat[] {
  return PAYS_OHADA.map((p) => ({
    code: p.code,
    nom: langue === "en" ? NOMS_ANGLAIS[p.code] ?? p.nom : p.nom,
    zone: p.zone,
    administration: p.administrationFiscale ?? null,
    tva: taux(p.code, "TVA_TAUX_NORMAL", date, langue),
    is: taux(p.code, "IS_TAUX", date, langue),
    impots: inventaireDuPays(p.code).length,
    taux: tauxDuPays(p.code).length,
    code_en_ligne: codesDuPays(p.code).some((c) => !c.douane && !c.unImpot),
  }));
}
