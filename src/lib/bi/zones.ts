/**
 * Synthèse géographique des ventes, calculée uniquement à partir des données
 * du dossier : CA HT et nombre de clients par zone. Aucune recommandation
 * générique : chaque constat cite un chiffre issu des ventes.
 */
import { normalizeTogoRegion, ZONE_NON_RENSEIGNEE } from "./togo-regions";

export interface LigneZoneBrute {
  zone: string | null;
  ca: number;
  clients: number;
}

export interface ZoneSynthese {
  zone: string;
  ca: number;
  part: number; // % du CA total, 0–100
  clients: number;
  caMoyenParClient: number | null;
}

export interface Constat {
  niveau: "info" | "attention";
  texte: string;
}

export interface SyntheseZones {
  zones: ZoneSynthese[];
  caTotal: number;
  caSansZone: number;
  partSansZone: number;
  zonesRenseignees: number;
  constats: Constat[];
}

/** Seuil à partir duquel une zone est signalée comme concentrant le CA. */
export const SEUIL_CONCENTRATION = 70;

const pct = (n: number) => `${Math.round(n)} %`;
const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;

export function syntheseZones(lignes: LigneZoneBrute[]): SyntheseZones {
  const agg = new Map<string, { ca: number; clients: number }>();
  for (const l of lignes) {
    const zone = normalizeTogoRegion(l.zone);
    const cur = agg.get(zone) ?? { ca: 0, clients: 0 };
    cur.ca += Number(l.ca) || 0;
    cur.clients += Number(l.clients) || 0;
    agg.set(zone, cur);
  }

  const caTotal = Array.from(agg.values()).reduce((s, z) => s + z.ca, 0);
  const zones: ZoneSynthese[] = Array.from(agg.entries())
    .map(([zone, { ca, clients }]) => ({
      zone,
      ca,
      part: caTotal > 0 ? (ca / caTotal) * 100 : 0,
      clients,
      caMoyenParClient: clients > 0 ? ca / clients : null,
    }))
    .sort((a, b) => b.ca - a.ca);

  const sansZone = agg.get(ZONE_NON_RENSEIGNEE);
  const caSansZone = sansZone?.ca ?? 0;
  const partSansZone = caTotal > 0 ? (caSansZone / caTotal) * 100 : 0;
  const renseignees = zones.filter((z) => z.zone !== ZONE_NON_RENSEIGNEE);

  const constats: Constat[] = [];
  if (caTotal <= 0) {
    return { zones, caTotal, caSansZone, partSansZone, zonesRenseignees: 0, constats };
  }

  if (caSansZone > 0) {
    constats.push({
      niveau: "attention",
      texte: `${pct(partSansZone)} du CA (${fcfa(caSansZone)}) provient de clients dont la fiche ne précise pas la zone. Ces montants ne sont attribués à aucune région.`,
    });
  }

  if (renseignees.length === 1) {
    constats.push({
      niveau: "info",
      texte: `Toutes les ventes localisées sont réalisées dans une seule zone : ${renseignees[0].zone}.`,
    });
  } else if (renseignees.length > 1) {
    const top = renseignees[0];
    const caLocalise = caTotal - caSansZone;
    const partLocalisee = caLocalise > 0 ? (top.ca / caLocalise) * 100 : 0;
    constats.push({
      niveau: partLocalisee >= SEUIL_CONCENTRATION ? "attention" : "info",
      texte:
        partLocalisee >= SEUIL_CONCENTRATION
          ? `${top.zone} concentre ${pct(partLocalisee)} du CA localisé : forte dépendance à une seule zone.`
          : `${top.zone} est la première zone avec ${pct(partLocalisee)} du CA localisé, sur ${renseignees.length} zones actives.`,
    });

    const clientUnique = renseignees.filter((z) => z.clients === 1 && z.ca > 0);
    for (const z of clientUnique) {
      constats.push({
        niveau: "info",
        texte: `${z.zone} : un seul client actif (${fcfa(z.ca)}). Le CA de cette zone dépend entièrement de lui.`,
      });
    }

    const avecMoyenne = renseignees.filter((z) => z.caMoyenParClient !== null);
    if (avecMoyenne.length > 1) {
      const max = avecMoyenne.reduce((a, b) => (b.caMoyenParClient! > a.caMoyenParClient! ? b : a));
      const min = avecMoyenne.reduce((a, b) => (b.caMoyenParClient! < a.caMoyenParClient! ? b : a));
      if (max.zone !== min.zone) {
        constats.push({
          niveau: "info",
          texte: `CA moyen par client : ${fcfa(max.caMoyenParClient!)} en ${max.zone}, contre ${fcfa(min.caMoyenParClient!)} en ${min.zone}.`,
        });
      }
    }
  }

  return { zones, caTotal, caSansZone, partSansZone, zonesRenseignees: renseignees.length, constats };
}
