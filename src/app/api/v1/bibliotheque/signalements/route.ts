export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { articleDuCode, codeArticles } from "@/lib/bibliotheque/textes-articles";
import { SignalementSchema } from "@/lib/bibliotheque/signalements";
import { prisma } from "@/lib/server/prisma";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";

/** Au-delà, sur une heure et tous lecteurs confondus, les envois sont refusés. */
const MAX_PAR_HEURE = 200;

// POST /api/v1/bibliotheque/signalements — faute signalée par un lecteur, sans compte ni donnée personnelle
export async function POST(req: NextRequest) {
  const limite = rateLimit([{ key: `signalement:ip:${clientIp(req)}`, limit: 10, windowMs: 10 * 60_000 }]);
  if (limite) return limite;

  const lu = SignalementSchema.safeParse(await req.json().catch(() => null));
  if (!lu.success) return NextResponse.json({ error: "VALIDATION_ERROR", message: "Signalement incomplet." }, { status: 422 });
  const { code, index, passage, message, site } = lu.data;
  if (site) return NextResponse.json({ recu: true }, { status: 201 }); // robot : rien n'est enregistré

  const trouve = codeArticles(code) ? await articleDuCode(code, index) : null;
  if (!trouve) return NextResponse.json({ error: "NOT_FOUND", message: "Article introuvable." }, { status: 404 });

  try {
    const recents = await prisma.signalementTexte.count({ where: { createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
    if (recents >= MAX_PAR_HEURE) return NextResponse.json({ error: "TOO_MANY_REQUESTS", message: "Trop de signalements reçus. Réessayez dans une heure." }, { status: 429 });
    await prisma.signalementTexte.create({ data: { code, articleIndex: index, numero: trouve.article.numero, passage, message } });
    return NextResponse.json({ recu: true }, { status: 201 });
  } catch (e) {
    console.error("[SIGNALEMENT_TEXTE_ERROR]", e);
    return NextResponse.json({ error: "INTERNAL_SERVER_ERROR", message: "Le signalement n'a pas pu être enregistré." }, { status: 500 });
  }
}
