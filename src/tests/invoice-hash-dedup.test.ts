import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createHash } from "crypto";
import { PrismaClient } from "@prisma/client";
import { describeDb } from "./helpers/db";

const TEST_TENANT_NAME = "__TEST_INVOICE_HASH_DEDUP__";

describe("Deduplication SHA-256 des images de facture (Section 7)", () => {
  it("Calcule un hash SHA-256 deterministe pour la meme image", () => {
    const imageBase64 =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const h1 = createHash("sha256").update(imageBase64).digest("hex");
    const h2 = createHash("sha256").update(imageBase64).digest("hex");
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });

  describeDb("Persistance (base de test)", () => {
    const prisma = new PrismaClient();
    let testTenantId = "";

    beforeAll(async () => {
      // Tenant DÉDIÉ aux tests — ne touche jamais aux dossiers clients
      await prisma.tenant.deleteMany({ where: { name: TEST_TENANT_NAME } });
      const tenant = await prisma.tenant.create({
        data: {
          name: TEST_TENANT_NAME,
          nif: "1000999999",
          regime: "REEL_NORMAL",
        },
      });
      testTenantId = tenant.id;
    });

    afterAll(async () => {
      // La suppression du tenant supprime ses hashes (onDelete: Cascade)
      await prisma.tenant.deleteMany({ where: { name: TEST_TENANT_NAME } });
      await prisma.$disconnect();
    });

    it("Detecte un doublon via la contrainte unique tenantId+hashSha256", async () => {
      const fakeHash = createHash("sha256")
        .update("test-image-001")
        .digest("hex");

      await prisma.factureImageHash.create({
        data: {
          tenantId: testTenantId,
          hashSha256: fakeHash,
          source: "OCR_SCAN",
          fileName: "facture-001.png",
        },
      });

      // Deuxieme insertion avec le meme hash -> doit lever une erreur unique
      await expect(
        prisma.factureImageHash.create({
          data: {
            tenantId: testTenantId,
            hashSha256: fakeHash,
            source: "OCR_SCAN",
            fileName: "facture-001-duplicate.png",
          },
        }),
      ).rejects.toThrow();
    });

    it("Trouve le hash existant via findUnique", async () => {
      const fakeHash = createHash("sha256")
        .update("test-image-002")
        .digest("hex");

      await prisma.factureImageHash.create({
        data: {
          tenantId: testTenantId,
          hashSha256: fakeHash,
          source: "MANUAL_UPLOAD",
        },
      });

      const found = await prisma.factureImageHash.findUnique({
        where: {
          tenantId_hashSha256: { tenantId: testTenantId, hashSha256: fakeHash },
        },
      });

      expect(found).not.toBeNull();
      expect(found?.hashSha256).toBe(fakeHash);
    });
  });
});
