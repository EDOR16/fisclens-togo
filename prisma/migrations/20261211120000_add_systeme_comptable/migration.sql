-- Système comptable du dossier : NORMAL (SYSCOHADA système normal),
-- SMT (système minimal de trésorerie) ou SYCEBNL (entités à but non lucratif).
-- Les dossiers existants restent au système normal.
ALTER TABLE "tenants" ADD COLUMN "systemeComptable" TEXT NOT NULL DEFAULT 'NORMAL';
