export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { normaliserPays } from "@/lib/pays/registre";
import { withGuard } from "@/lib/server/with-guard";
import { idsHorsClients } from "@/lib/server/dossiers-hors-clients";
import { prisma } from "@/lib/server/prisma";

// GET /api/v1/admin/tenants — liste complète des tenants avec détails
export const GET = withGuard(
  async (req: NextRequest) => {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const plan = searchParams.get("plan") || "";

    const [tous, exclus] = await Promise.all([
      prisma.tenant.findMany({
      where: {
        AND: [
          search
            ? {
                OR: [
                  { name: { contains: search, mode: "insensitive" } },
                  { nif: { contains: search, mode: "insensitive" } },
                  { city: { contains: search, mode: "insensitive" } },
                ],
              }
            : {},
          plan ? { plan: plan as "STARTER" | "PRO" | "PREMIUM" } : {},
        ],
      },
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: {
            userTenants: true,
            ecritures: true,
          },
        },
      },
      }),
      idsHorsClients(),
    ]);
    const essais = tous.filter((t) => exclus.includes(t.id)).length;
    const tenants = searchParams.get("essai") === "1" ? tous : tous.filter((t) => !exclus.includes(t.id));

    const formatted = tenants.map((t) => ({
      id: t.id,
      name: t.name,
      regime: t.regime,
      nif: t.nif || "—",
      rccm: t.rccm || "—",
      cnssNumber: t.cnssNumber || "—",
      centreFiscal: t.centreFiscal || "—",
      formeJuridique: t.formeJuridique || "—",
      secteurActivite: t.secteurActivite || "—",
      phone: t.phone || "—",
      address: t.address || "—",
      city: t.city || "—",
      pays: normaliserPays(t.pays).nom,
      exerciceOuvert: t.exerciceOuvert,
      plan: t.plan,
      userCount: t._count.userTenants,
      ecritureCount: t._count.ecritures,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
      isAdminTenant: t.id === "tenant-fisclens-admin",
    }));

    const planStats = {
      STARTER: formatted.filter((t) => !t.isAdminTenant && t.plan === "STARTER").length,
      PRO: formatted.filter((t) => !t.isAdminTenant && t.plan === "PRO").length,
      PREMIUM: formatted.filter((t) => !t.isAdminTenant && t.plan === "PREMIUM").length,
    };

    return NextResponse.json({ tenants: formatted, planStats, essais });
  },
  { requireSuperAdmin: true }
);
