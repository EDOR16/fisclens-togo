export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/bi/dashboard/profitability
 * Rentabilité : marges par produit/catégorie et seuil de rentabilité.
 * Les charges fixes viennent de la comptabilité (comptes 62 à 68 des 12 derniers mois),
 * jamais d'un pourcentage forfaitaire du CA.
 */

import { NextRequest, NextResponse } from "next/server";
import { withTenantGuard, GuardContext } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { getProfitabilityByCategory } from "@/lib/bi/aggregates";
import { margeLigne, seuilRentabilite } from "@/lib/bi/rentabilite";

export const GET = withTenantGuard(async (req: NextRequest, { tenantId }: GuardContext) => {
  try {
    const today = new Date();
    const fin = today.toISOString().slice(0, 10);
    const debutDate = new Date(today);
    debutDate.setFullYear(debutDate.getFullYear() - 1);
    debutDate.setDate(debutDate.getDate() + 1);
    const debut = debutDate.toISOString().slice(0, 10);

    const [categories, rawProducts, douzeMois, achatsDouzeMois, chargesFixesRow] = await Promise.all([
      getProfitabilityByCategory(tenantId),
      prisma.$queryRaw<Array<{ productCode: string; productName: string; ca: bigint; costAchat: bigint }>>`
        SELECT pr.code AS "productCode", pr.designation AS "productName",
               COALESCE(SUM(s."montantHT"), 0)::bigint AS ca,
               COALESCE(SUM(s.quantity * pr."costAchatHT"), 0)::bigint AS "costAchat"
        FROM sales s
        JOIN product_refs pr ON s."productId" = pr.id
        WHERE s."tenantId" = ${tenantId}
        GROUP BY pr.id, pr.code, pr.designation
      `,
      prisma.$queryRaw<Array<{ ca: bigint; cout: bigint }>>`
        SELECT COALESCE(SUM(s."montantHT"), 0)::bigint AS ca,
               COALESCE(SUM(s.quantity * COALESCE(pr."costAchatHT", 0)), 0)::bigint AS cout
        FROM sales s
        LEFT JOIN product_refs pr ON s."productId" = pr.id
        WHERE s."tenantId" = ${tenantId} AND s.date >= ${debut} AND s.date <= ${fin}
      `,
      prisma.$queryRaw<Array<{ total: bigint }>>`
        SELECT COALESCE(SUM("montantHT"), 0)::bigint AS total
        FROM purchases
        WHERE "tenantId" = ${tenantId} AND date >= ${debut} AND date <= ${fin}
      `,
      prisma.$queryRaw<Array<{ total: number; lignes: bigint }>>`
        SELECT COALESCE(SUM(l.debit - l.credit), 0)::float AS total, COUNT(*)::bigint AS lignes
        FROM ecriture_lines l
        JOIN ecritures e ON l."ecritureId" = e.id
        WHERE e."tenantId" = ${tenantId}
          AND e.status IN ('VALIDE', 'CLOTURE')
          AND e.date >= ${debut} AND e.date <= ${fin}
          AND substring(l."accountCode", 1, 2) IN ('62','63','64','65','66','67','68')
      `,
    ]);

    const productMargins = rawProducts
      .map((p) => {
        const ca = Number(p.ca);
        const costAchat = Number(p.costAchat);
        return { productCode: p.productCode, productName: p.productName, ca, costAchat, ...margeLigne({ ca, costAchat }) };
      })
      .sort((a, b) => (b.margin ?? -Infinity) - (a.margin ?? -Infinity) || b.ca - a.ca);

    const caDouzeMois = Number(douzeMois[0]?.ca || 0);
    const coutVendus = Number(douzeMois[0]?.cout || 0);
    const achats = Number(achatsDouzeMois[0]?.total || 0);
    const coutDouzeMois = coutVendus > 0 ? coutVendus : achats > 0 ? achats : null;
    const sourceCout = coutVendus > 0 ? "COUT_ARTICLES_VENDUS" : achats > 0 ? "ACHATS_ENREGISTRES" : null;
    const chargesFixes = Number(chargesFixesRow[0]?.lignes || 0) > 0 ? Math.round(Number(chargesFixesRow[0]?.total || 0)) : null;

    const seuil = seuilRentabilite({ caDouzeMois, coutDouzeMois, chargesFixes });

    return NextResponse.json({
      success: true,
      data: {
        profitabilityByCategory: categories,
        categoryProfitability: categories,
        productMargins,
        produitsSansCout: productMargins.filter((p) => !p.coutRenseigne).length,
        breakEvenAnalysis: {
          periode: { debut, fin },
          caDouzeMois,
          coutDouzeMois,
          sourceCout,
          chargesFixes,
          contributionMarginPercent: seuil.tauxMargeContributive,
          breakEvenPoint: seuil.seuilRentabilite,
          atteint: seuil.atteint,
          raison: seuil.raison,
          isAchievable: seuil.raison === "OK",
        },
      },
    });
  } catch (error) {
    console.error("Erreur dashboard rentabilité:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
});
