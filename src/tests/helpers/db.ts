import { describe } from "vitest";

/** Vrai si une base de test dédiée est configurée (voir src/tests/setup-db.ts). */
export const hasTestDb = Boolean(process.env.TEST_DATABASE_URL);

/** describe() pour les tests qui ont besoin de la base : ignoré sans TEST_DATABASE_URL. */
export const describeDb = describe.skipIf(!hasTestDb);
