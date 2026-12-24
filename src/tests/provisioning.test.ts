import { describe, it, expect, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import { provisionTenant } from "@/lib/server/provisioning";
import { describeDb } from "./helpers/db";

const prisma = new PrismaClient();

describeDb(
  "📦 PROVISIONING RÉEL — Espace de Travail Vierge & Conforme",
  { timeout: 30000 },
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      // Nettoyage : uniquement ce que CE test a créé (cascade sur plan de comptes, calendrier, audit...)
      await prisma.tenant.deleteMany({
        where: { id: { in: createdTenantIds } },
      });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
      await prisma.$disconnect();
    });

    it("Provisionne un tenant réel, vide de toute écriture et prêt à l'emploi", async () => {
      const uniqueEmail = `cabinet.test.${Date.now()}@fisc-togo.tg`;

      // 1. Créer un utilisateur test unique
      const user = await prisma.user.create({
        data: {
          email: uniqueEmail,
          name: "Cabinet Alpha Togo",
          passwordHash: "$2a$10$abcdefghijklmnopqrstuv",
          require2fa: false,
        },
      });
      createdUserIds.push(user.id);

      // 2. Exécuter le provisioning
      const tenant = await provisionTenant({
        tenantName: "CABINET ALPHA & ASSOCIÉS TOGO",
        ownerUserId: user.id,
        regime: "REEL_NORMAL",
        role: "CABINET",
        ip: "127.0.0.1",
        userAgent: "Vitest-Test-Agent",
      });
      createdTenantIds.push(tenant.id);

      expect(tenant.id).toBeDefined();
      expect(tenant.name).toBe("CABINET ALPHA & ASSOCIÉS TOGO");

      // 3. Vérifier que le plan de comptes SYSCOHADA (Classes 1 à 8) est complet (> 40 comptes)
      const accountsCount = await prisma.comptePlan.count({
        where: { tenantId: tenant.id },
      });
      expect(accountsCount).toBeGreaterThan(40);

      // 4. Vérifier que l'espace est 100% VIERGE (0 écriture simulée)
      const ecrituresCount = await prisma.ecriture.count({
        where: { tenantId: tenant.id },
      });
      expect(ecrituresCount).toBe(0);

      // 5. Vérifier la génération du calendrier fiscal OTR Togo
      const obligations = await prisma.calendarObligation.findMany({
        where: { tenantId: tenant.id },
      });
      expect(obligations.length).toBeGreaterThan(10);

      const tvaObligations = obligations.filter((o) =>
        o.key.startsWith("TVA-"),
      );
      expect(tvaObligations.length).toBe(12); // 12 mois de TVA
      expect(tvaObligations.every((o) => o.dueDate.endsWith("-15"))).toBe(true); // Exigible au 15

      const hasPatente = obligations.some((o) => o.key.startsWith("PATENTE-"));
      expect(hasPatente).toBe(true);

      const hasLiasse = obligations.some((o) => o.key.startsWith("LIASSE-"));
      expect(hasLiasse).toBe(true);

      // 6. Vérifier les consentements actifs (loi n° 2019-014)
      const consents = await prisma.consentRecord.findMany({
        where: { userId: user.id },
      });
      expect(consents.length).toBe(2); // CGU + CONFIDENTIALITE
      expect(consents.some((c) => c.type === "CGU")).toBe(true);
      expect(consents.some((c) => c.type === "CONFIDENTIALITE")).toBe(true);

      // 7. Vérifier que le rôle CABINET a activé le 2FA obligatoire
      const updatedUser = await prisma.user.findUnique({
        where: { id: user.id },
      });
      expect(updatedUser?.require2fa).toBe(true);

      // 8. Vérifier la piste d'audit
      const audit = await prisma.auditLog.findFirst({
        where: { tenantId: tenant.id, action: "TENANT_PROVISIONED" },
      });
      expect(audit).not.toBeNull();
    });
  },
);
