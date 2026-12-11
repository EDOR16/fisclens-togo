-- Abonnement payé par T-Money, validé par l'administrateur
ALTER TABLE "tenants" ADD COLUMN "abonnementFin" TIMESTAMP(3);

CREATE TABLE "paiements_abonnement" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "demandeParId" TEXT,
    "plan" "SubscriptionPlan" NOT NULL,
    "mois" INTEGER NOT NULL,
    "montant" INTEGER NOT NULL,
    "moyen" TEXT NOT NULL DEFAULT 'TMONEY',
    "numeroPayeur" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'EN_ATTENTE',
    "motifRefus" TEXT,
    "traiteParId" TEXT,
    "traiteLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "paiements_abonnement_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "paiements_abonnement_moyen_reference_key" ON "paiements_abonnement"("moyen", "reference");
CREATE INDEX "paiements_abonnement_statut_createdAt_idx" ON "paiements_abonnement"("statut", "createdAt");

ALTER TABLE "paiements_abonnement" ADD CONSTRAINT "paiements_abonnement_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
