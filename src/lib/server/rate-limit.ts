import { NextRequest, NextResponse } from "next/server";

/**
 * Limiteur de débit en mémoire (fenêtre fixe), par instance serverless.
 * Protection « au mieux » contre le brute-force sur les routes d'authentification :
 * sur Vercel, chaque instance a son propre compteur. Pour une limite globale
 * stricte, remplacer par un stockage partagé (Upstash Redis, Vercel KV…).
 */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

/** Retourne true si la requête est autorisée, false si la limite est atteinte. */
export function hit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (buckets.size > 10_000) {
    buckets.forEach((b, k) => {
      if (b.resetAt <= now) buckets.delete(k);
    });
  }
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

/** Applique une ou plusieurs limites ; renvoie une réponse 429 si l'une est dépassée. */
export function rateLimit(
  rules: Array<{ key: string; limit: number; windowMs: number }>
): NextResponse | null {
  for (const r of rules) {
    if (!hit(r.key, r.limit, r.windowMs)) {
      return NextResponse.json(
        { error: "TOO_MANY_REQUESTS", message: "Trop de tentatives. Réessayez dans quelques minutes." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(r.windowMs / 1000)) } }
      );
    }
  }
  return null;
}

/** Réinitialise les compteurs (tests). */
export function __resetRateLimits() {
  buckets.clear();
}
