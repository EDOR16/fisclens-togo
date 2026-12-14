-- Pays et secteur réglementaire du dossier. Les dossiers existants deviennent « Togo ».
ALTER TABLE "tenants" ADD COLUMN "pays" TEXT NOT NULL DEFAULT 'TG';
ALTER TABLE "tenants" ADD COLUMN "secteurReglementaire" TEXT NOT NULL DEFAULT 'GENERAL';
