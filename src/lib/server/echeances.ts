import { CALENDAR_RULES, type Regime } from "./calendar-rules";

/**
 * Calcul des prochaines échéances fiscales et sociales d'un dossier, à partir
 * du référentiel CALENDAR_RULES. Fonction pure (sans base de données) : les
 * dates sont toujours justes, quel que soit l'exercice, contrairement à la
 * table calendar_obligations qui n'est générée qu'à l'inscription.
 *
 * Dates légales brutes : les reports pour week-end ou jour férié ne sont pas appliqués.
 */

export type StatutEcheance = "DEPASSEE" | "URGENTE" | "A_VENIR" | "PLANIFIEE" | "TRANSMISE" | "A_PARAMETRER";

export type Echeance = {
  key: string;
  label: string;
  dueDate: string; // YYYY-MM-DD
  freq: string;
  legalRef: string;
  joursRestants: number;
  statut: StatutEcheance;
};

const MOIS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

const pad = (n: number) => String(n).padStart(2, "0");

/** Échéance d'une obligation mensuelle : le `day` du mois qui suit la période (1–12). */
export function monthlyDueDate(year: number, periodMonth: number, day = 15): string {
  const dueYear = periodMonth === 12 ? year + 1 : year;
  const dueMonth = periodMonth === 12 ? 1 : periodMonth + 1;
  return `${dueYear}-${pad(dueMonth)}-${pad(day)}`;
}

/** Nombre de jours calendaires entre deux dates YYYY-MM-DD (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export function statutFromDays(jours: number): StatutEcheance {
  if (jours < 0) return "DEPASSEE";
  if (jours <= 7) return "URGENTE";
  if (jours <= 30) return "A_VENIR";
  return "PLANIFIEE";
}

type Occurrence = Omit<Echeance, "joursRestants" | "statut"> & { aParametrer?: boolean };

function occurrencesForYear(regime: Regime, year: number): Occurrence[] {
  const out: Occurrence[] = [];
  const rules = CALENDAR_RULES.filter(
    (r) => r.regimes === "TOUS" || (r.regimes as Regime[]).includes(regime)
  );

  for (const r of rules) {
    if (r.freq === "MENSUELLE") {
      for (let p = 1; p <= 12; p++) {
        out.push({
          key: `${r.key}-${year}-${pad(p)}`,
          label: `${r.label} — ${MOIS[p - 1]} ${year}`,
          dueDate: monthlyDueDate(year, p, r.day ?? 15),
          freq: r.freq,
          legalRef: r.legalRef,
        });
      }
    } else if (r.freq === "ANNUELLE") {
      out.push({
        key: `${r.key}-${year}`,
        label: r.label,
        dueDate: `${year}-${pad(r.month ?? 3)}-${pad(r.day ?? 31)}`,
        freq: r.freq,
        legalRef: r.legalRef,
      });
    } else {
      const ends = ["03-31", "06-30", "09-30", "12-31"];
      ends.forEach((end, i) =>
        out.push({
          key: `${r.key}-${year}-T${i + 1}`,
          label: `${r.label} — T${i + 1} ${year}`,
          dueDate: `${year}-${end}`,
          freq: r.freq,
          legalRef: r.legalRef,
          aParametrer: r.aParametrer,
        })
      );
    }
  }
  return out;
}

export type CustomObligation = { key: string; label: string; dueDate: string; freq: string; legalRef: string; status: string };

export function computeEcheances(params: {
  regime: string;
  today: string; // YYYY-MM-DD
  transmittedKeys?: Set<string>;
  custom?: CustomObligation[];
  pastDays?: number;
  horizonDays?: number;
  limit?: number;
}): Echeance[] {
  const { today, transmittedKeys = new Set(), custom = [], pastDays = 15, horizonDays = 60, limit = 6 } = params;
  const regime = (["REEL_NORMAL", "RSI", "TPU"].includes(params.regime) ? params.regime : "REEL_NORMAL") as Regime;
  const year = Number(today.slice(0, 4));

  const all: Occurrence[] = [
    ...occurrencesForYear(regime, year - 1),
    ...occurrencesForYear(regime, year),
    ...occurrencesForYear(regime, year + 1),
    ...custom.map((c) => ({ key: c.key, label: c.label, dueDate: c.dueDate, freq: c.freq, legalRef: c.legalRef })),
  ];
  const customTransmitted = new Set(custom.filter((c) => c.status === "TRANSMIS").map((c) => c.key));

  return all
    .map((o) => {
      const joursRestants = daysBetween(today, o.dueDate);
      let statut: StatutEcheance = statutFromDays(joursRestants);
      if (transmittedKeys.has(o.key) || customTransmitted.has(o.key)) statut = "TRANSMISE";
      else if (o.aParametrer) statut = "A_PARAMETRER";
      return { key: o.key, label: o.label, dueDate: o.dueDate, freq: o.freq, legalRef: o.legalRef, joursRestants, statut };
    })
    .filter((e) => e.joursRestants >= -pastDays && e.joursRestants <= horizonDays)
    .filter((e) => !(e.statut === "TRANSMISE" && e.joursRestants < 0))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.label.localeCompare(b.label))
    .slice(0, limit);
}
