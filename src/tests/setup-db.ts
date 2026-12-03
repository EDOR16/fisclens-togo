/**
 * Isolation de la base de données pour les tests.
 *
 * Les tests qui touchent la base ne tournent QUE si TEST_DATABASE_URL est défini.
 * Cette URL remplace DATABASE_URL pour toute la durée des tests, de sorte que
 * ni les tests ni le code applicatif (provisionTenant, runCspEvaluation...) ne
 * puissent atteindre la base de production configurée dans .env.
 *
 * Sans TEST_DATABASE_URL, les suites "DB" sont ignorées (skip) et les tests
 * purs tournent normalement.
 */
import { readFileSync } from "fs";
import path from "path";

function readEnvFileValue(key: string): string | undefined {
  try {
    const content = readFileSync(path.resolve(__dirname, "../../.env"), "utf8");
    const match = content.match(
      new RegExp(`^${key}\\s*=\\s*"?([^"\\r\\n]*)"?`, "m"),
    );
    return match?.[1];
  } catch {
    return undefined;
  }
}

const testUrl = process.env.TEST_DATABASE_URL;

if (testUrl) {
  const prodUrls = [
    readEnvFileValue("DATABASE_URL"),
    readEnvFileValue("DIRECT_URL"),
  ].filter(Boolean);
  if (prodUrls.includes(testUrl)) {
    throw new Error(
      "TEST_DATABASE_URL pointe sur la même base que .env (production). " +
        "Utilisez une base de test dédiée.",
    );
  }
  process.env.DATABASE_URL = testUrl;
  process.env.DIRECT_URL = process.env.TEST_DIRECT_URL ?? testUrl;
} else {
  delete process.env.DATABASE_URL;
  delete process.env.DIRECT_URL;
}
