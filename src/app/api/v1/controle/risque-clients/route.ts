export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import {
  STATUTS_COMPTABILISES,
  RAISON_ENCOURS_ECHU,
  calculerDelais,
  dsoGlobal,
  encoursClient,
  niveauRisque,
  plafondClient,
  rattacherLignes,
  solde411,
  type Ligne411,
} from "@/lib/controle/risque-clients";

export const GET = withGuard(async (_req: NextRequest, { tenantId }) => {
  const dateReference = new Date().toISOString().slice(0, 10);

  // Lignes du compte 411 (Clients), écritures validées ou clôturées uniquement
  const rows = await prisma.ecritureLine.findMany({
    where: {
      accountCode: { startsWith: "411" },
      ecriture: { tenantId, status: { in: [...STATUTS_COMPTABILISES] } },
    },
    select: {
      accountCode: true,
      libelle: true,
      debit: true,
      credit: true,
      ecriture: { select: { date: true, piece: true, libelle: true } },
    },
  });

  const lignes: Ligne411[] = rows.map((l) => ({
    accountCode: l.accountCode,
    libelle: l.libelle,
    libelleEcriture: l.ecriture.libelle,
    piece: l.ecriture.piece,
    date: l.ecriture.date,
    debit: Number(l.debit),
    credit: Number(l.credit),
  }));

  const [clientRefs, dernieresVentes] = await Promise.all([
    prisma.clientRef.findMany({
      where: { tenantId },
      select: { id: true, code: true, name: true, zoneGeo: true, encoursAutorise: true },
      orderBy: { name: "asc" },
    }),
    prisma.sale.groupBy({
      by: ["clientId"],
      where: { tenantId },
      _max: { date: true },
    }),
  ]);
  const derniereVenteParClient = new Map(dernieresVentes.map((v) => [v.clientId, v._max.date]));

  const rattachement = rattacherLignes(
    lignes,
    clientRefs.map((c) => ({ id: c.id, code: c.code, nom: c.name })),
  );

  const clients = clientRefs.map((c) => {
    const lignesClient = rattachement.parClient.get(c.id);
    const encours = encoursClient(lignesClient);
    const plafond = plafondClient(Number(c.encoursAutorise));
    const score = niveauRisque(encours, plafond);
    const delais = lignesClient
      ? calculerDelais(lignesClient, dateReference)
      : {
          delaiMoyenReglement: { valeur: null, raison: encours.raison },
          ancienneteSoldeOuvert: { valeur: null, raison: encours.raison },
        };
    const comptes = Array.from(new Set((lignesClient ?? []).map((l) => l.accountCode))).sort();
    return {
      id: c.id,
      code: c.code,
      nom: c.name,
      comptes,
      zone: c.zoneGeo,
      nbEcritures: lignesClient?.length ?? 0,
      encours: encours.valeur,
      encoursRaison: encours.raison,
      encoursAutorise: plafond.valeur,
      encoursAutoriseRaison: plafond.raison,
      delaiMoyenReglementJours: delais.delaiMoyenReglement.valeur,
      delaiMoyenReglementRaison: delais.delaiMoyenReglement.raison,
      ancienneteSoldeJours: delais.ancienneteSoldeOuvert.valeur,
      ancienneteSoldeRaison: delais.ancienneteSoldeOuvert.raison,
      score: score.valeur,
      scoreRaison: score.raison,
      derniereVente: derniereVenteParClient.get(c.id) ?? null,
    };
  });

  const dso = dsoGlobal(lignes, dateReference);
  const somme = (ls: Ligne411[]) => ls.reduce((s, l) => s + l.debit - l.credit, 0);

  return NextResponse.json({
    dateReference,
    nbLignes411: lignes.length,
    encoursTotal: lignes.length > 0 ? solde411(lignes) : null,
    encoursTotalRaison: lignes.length > 0 ? null : "Aucune écriture 411 validée ou clôturée",
    encoursEchu: null,
    encoursEchuRaison: RAISON_ENCOURS_ECHU,
    dsoJours: dso.valeur,
    dsoRaison: dso.raison,
    nonRattache: {
      lignes: rattachement.nonRattachees.length,
      solde: somme(rattachement.nonRattachees),
    },
    ambigu: {
      lignes: rattachement.ambigues.length,
      solde: somme(rattachement.ambigues),
    },
    clients,
  });
});
