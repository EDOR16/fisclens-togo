-- CreateTable
CREATE TABLE "axes_analytiques" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 1,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "axes_analytiques_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sections_analytiques" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "axeId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sections_analytiques_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ventilations_analytiques" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "ligneId" TEXT NOT NULL,
    "axeId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "montant" BIGINT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ventilations_analytiques_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regles_ventilation" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "accountPrefix" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "pourcentage" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "regles_ventilation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "axes_analytiques_tenantId_idx" ON "axes_analytiques"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "axes_analytiques_tenantId_code_key" ON "axes_analytiques"("tenantId", "code");

-- CreateIndex
CREATE INDEX "sections_analytiques_tenantId_idx" ON "sections_analytiques"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "sections_analytiques_axeId_code_key" ON "sections_analytiques"("axeId", "code");

-- CreateIndex
CREATE INDEX "ventilations_analytiques_tenantId_sectionId_idx" ON "ventilations_analytiques"("tenantId", "sectionId");

-- CreateIndex
CREATE INDEX "ventilations_analytiques_ligneId_idx" ON "ventilations_analytiques"("ligneId");

-- CreateIndex
CREATE UNIQUE INDEX "ventilations_analytiques_ligneId_sectionId_key" ON "ventilations_analytiques"("ligneId", "sectionId");

-- CreateIndex
CREATE INDEX "regles_ventilation_tenantId_idx" ON "regles_ventilation"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "regles_ventilation_tenantId_accountPrefix_sectionId_key" ON "regles_ventilation"("tenantId", "accountPrefix", "sectionId");

-- AddForeignKey
ALTER TABLE "axes_analytiques" ADD CONSTRAINT "axes_analytiques_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections_analytiques" ADD CONSTRAINT "sections_analytiques_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections_analytiques" ADD CONSTRAINT "sections_analytiques_axeId_fkey" FOREIGN KEY ("axeId") REFERENCES "axes_analytiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ventilations_analytiques" ADD CONSTRAINT "ventilations_analytiques_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ventilations_analytiques" ADD CONSTRAINT "ventilations_analytiques_ligneId_fkey" FOREIGN KEY ("ligneId") REFERENCES "ecriture_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ventilations_analytiques" ADD CONSTRAINT "ventilations_analytiques_axeId_fkey" FOREIGN KEY ("axeId") REFERENCES "axes_analytiques"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ventilations_analytiques" ADD CONSTRAINT "ventilations_analytiques_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections_analytiques"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regles_ventilation" ADD CONSTRAINT "regles_ventilation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regles_ventilation" ADD CONSTRAINT "regles_ventilation_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections_analytiques"("id") ON DELETE CASCADE ON UPDATE CASCADE;

