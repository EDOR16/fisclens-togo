-- Fautes signalées par les lecteurs dans les textes de la bibliothèque. Aucune donnée personnelle.
CREATE TABLE "signalements_texte" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "articleIndex" INTEGER NOT NULL,
    "numero" TEXT NOT NULL,
    "passage" TEXT NOT NULL DEFAULT '',
    "message" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'A_TRAITER',
    "traiteParId" TEXT,
    "traiteLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "signalements_texte_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "signalements_texte_statut_createdAt_idx" ON "signalements_texte"("statut", "createdAt");

-- La table n'est lue et écrite que par le serveur du site : aucun accès par l'API publique de la base.
ALTER TABLE "signalements_texte" ENABLE ROW LEVEL SECURITY;
