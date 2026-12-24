-- Ventes de FiscLens (services vendus, abonnements payés hors T-Money), saisies par l'administrateur.
CREATE TABLE "ventes_fisclens" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'SERVICE',
    "libelle" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "moyen" TEXT NOT NULL DEFAULT 'ESPECES',
    "dateVente" TIMESTAMP(3) NOT NULL,
    "creeParId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ventes_fisclens_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ventes_fisclens_dateVente_idx" ON "ventes_fisclens"("dateVente");

-- La table n'est lue et écrite que par le serveur du site : aucun accès par l'API publique de la base.
ALTER TABLE "ventes_fisclens" ENABLE ROW LEVEL SECURITY;
