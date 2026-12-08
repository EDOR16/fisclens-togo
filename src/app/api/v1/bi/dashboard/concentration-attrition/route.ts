export const dynamic = "force-dynamic";

/**
 * GET /api/v1/bi/dashboard/concentration-attrition
 * Concentration du CA par client (12 mois glissants, comparés aux 12 mois
 * précédents) et clients à risque de départ, à partir des ventes enregistrées.
 */

import { NextRequest, NextResponse } from "next/server";
import { withTenantGuard, GuardContext } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import {
  attrition,
  concentration,
  dateArret,
  periode12Mois,
  type VenteClient,
} from "@/lib/bi/clients-analyse";

export const GET = withTenantGuard(async (_req: NextRequest, { tenantId }: GuardContext) => {
  const [sales, clientRefs] = await Promise.all([
    prisma.sale.findMany({
      where: { tenantId },
      select: { clientId: true, date: true, montantHT: true },
    }),
    prisma.clientRef.findMany({
      where: { tenantId },
      select: { id: true, code: true, name: true },
    }),
  ]);

  const ventes: VenteClient[] = sales.map((s) => ({
    clientId: s.clientId,
    date: s.date,
    montantHT: Number(s.montantHT),
  }));

  const arret = dateArret(ventes);
  if (!arret) {
    return NextResponse.json({
      dateArret: null,
      raison: "Aucune vente enregistrée dans le Workspace BI",
      concentration: null,
      concentrationPrecedente: null,
      attrition: null,
      clients: {},
    });
  }

  const p = periode12Mois(arret);
  const pPrec = periode12Mois(p.debut);
  const conc = concentration(ventes, p);
  const concPrec = concentration(ventes, pPrec);
  const attr = attrition(ventes, arret);

  const top = conc.classement.slice(0, 10);
  const aSuivre = attr.clients.filter((c) => c.statut !== "ACTIF").slice(0, 50);
  const ids = new Set([...top.map((c) => c.clientId), ...aSuivre.map((c) => c.clientId)]);
  const noms = Object.fromEntries(
    clientRefs.filter((c) => ids.has(c.id)).map((c) => [c.id, { code: c.code, nom: c.name }]),
  );

  return NextResponse.json({
    dateArret: arret,
    raison: null,
    concentration: { ...conc, classement: top },
    concentrationPrecedente: {
      periode: concPrec.periode,
      caTotal: concPrec.caTotal,
      nbClientsActifs: concPrec.nbClientsActifs,
      parts: concPrec.parts,
      hhi: concPrec.hhi,
      niveau: concPrec.niveau,
      raison: concPrec.raison,
    },
    attrition: {
      ...attr,
      // Liste détaillée : clients perdus, à risque et indéterminés (les actifs sont résumés)
      clients: aSuivre,
    },
    clients: noms,
  });
});
