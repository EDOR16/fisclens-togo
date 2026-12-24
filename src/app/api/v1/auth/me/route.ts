// src/app/api/v1/auth/me/route.ts
import { NextRequest, NextResponse } from "next/server";
import { withGuard } from "@/lib/server/with-guard";
import { prisma } from "@/lib/server/prisma";
import { etatDoubleAuth } from "@/lib/server/deux-facteurs";

export const dynamic = 'force-dynamic'; // Empêche le build-time execution

export const GET = withGuard(async (req, ctx) => {
  let tenantIds: string[] = [];
  let tenants: Array<{
    id: string;
    name: string;
    regime: string;
    systemeComptable: string;
    pays: string;
    exerciceOuvert: boolean;
    plan: any;
  }> = [];

  if (ctx.isSuperAdmin) {
    const allTenants = await prisma.tenant.findMany({
      orderBy: { createdAt: "desc" },
    });
    tenantIds = allTenants.map((t) => t.id);
    tenants = allTenants.map((t) => ({
      id: t.id,
      name: t.name,
      regime: t.regime,
      systemeComptable: t.systemeComptable,
      pays: t.pays,
      exerciceOuvert: t.exerciceOuvert,
      plan: t.plan,
    }));
  } else {
    const userTenants = await prisma.userTenant.findMany({
      where: { userId: ctx.userId },
      include: { tenant: true },
    });
    tenantIds = userTenants.map((ut) => ut.tenantId);
    tenants = userTenants.map((ut) => ({
      id: ut.tenant.id,
      name: ut.tenant.name,
      regime: ut.tenant.regime,
      systemeComptable: ut.tenant.systemeComptable,
      pays: ut.tenant.pays,
      exerciceOuvert: ut.tenant.exerciceOuvert,
      plan: ut.tenant.plan,
    }));
  }

  const compte = await prisma.user.findUnique({
    where: { id: ctx.userId },
    select: { require2fa: true, twoFaSecret: true, backupCodes: true },
  });

  return NextResponse.json({
    userId: ctx.userId,
    email: ctx.user?.email || "system@fisclens.tg",
    name: ctx.user?.name || "Utilisateur",
    role: ctx.isSuperAdmin ? "ADMIN_SYS" : (ctx.role || "GERANT"),
    isSuperAdmin: ctx.isSuperAdmin || false,
    tenantIds: tenantIds,
    tenants: tenants,
    require2fa: compte?.require2fa ?? false,
    doubleAuth: compte ? etatDoubleAuth(compte) : "INACTIVE",
  });
}, { requireTenant: false }); // le propriétaire de FiscLens peut n'avoir aucun dossier
