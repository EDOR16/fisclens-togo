-- CreateTable
CREATE TABLE "budgets_analytiques" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "exercice" INTEGER NOT NULL,
    "rubrique" TEXT NOT NULL,
    "montant" BIGINT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budgets_analytiques_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "budgets_analytiques_tenantId_exercice_idx" ON "budgets_analytiques"("tenantId", "exercice");

-- CreateIndex
CREATE UNIQUE INDEX "budgets_analytiques_sectionId_exercice_rubrique_key" ON "budgets_analytiques"("sectionId", "exercice", "rubrique");

-- AddForeignKey
ALTER TABLE "budgets_analytiques" ADD CONSTRAINT "budgets_analytiques_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budgets_analytiques" ADD CONSTRAINT "budgets_analytiques_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections_analytiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

