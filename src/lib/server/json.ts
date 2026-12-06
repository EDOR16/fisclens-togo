/**
 * Convertit récursivement les BigInt (montants Prisma) en nombres pour la
 * sérialisation JSON — JSON.stringify lève une erreur sur un BigInt.
 * Les montants FCFA restent très en deçà de Number.MAX_SAFE_INTEGER.
 */
export function jsonSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? Number(v) : v)));
}
