export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/server/prisma";
import { signJwt } from "@/lib/server/jwt";
import { provisionTenant } from "@/lib/server/provisioning";
import { CODES_PAYS_SELECTIONNABLES } from "@/lib/pays/registre";
import { journaliserConnexion } from "@/lib/server/journal-connexions";
import { rateLimit, clientIp as getClientIp } from "@/lib/server/rate-limit";

const RegisterInputSchema = z.object({
  companyName: z.string().min(2, "Le nom de l'entreprise ou du cabinet est requis"),
  email: z.string().email("Adresse email invalide"),
  password: z
    .string()
    .min(10, "Le mot de passe doit contenir au moins 10 caractères pour la sécurité des données financières"),
  regime: z.enum(["REEL_NORMAL", "RSI", "TPU"]).default("REEL_NORMAL"),
  pays: z.enum(CODES_PAYS_SELECTIONNABLES).default("TG"),
  nif: z.string().optional(),
  rccm: z.string().optional(),
  cnssNumber: z.string().optional(),
  centreFiscal: z.string().optional(),
  formeJuridique: z.string().optional(),
  secteurActivite: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  role: z.enum(["GERANT", "COMPTABLE", "CABINET"]).default("GERANT"),
  cgu: z.literal(true, {
    errorMap: () => ({ message: "Vous devez accepter les Conditions Générales d'Utilisation" }),
  }),
  confidentialite: z.literal(true, {
    errorMap: () => ({
      message: "Vous devez accepter la politique de confidentialité (loi togolaise n° 2019-014)",
    }),
  }),
});

export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit([{ key: `register:ip:${getClientIp(req)}`, limit: 10, windowMs: 60 * 60_000 }]);
    if (limited) return limited;

    const body = await req.json();
    const parsed = RegisterInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const {
      companyName,
      email,
      password,
      regime,
      pays,
      nif,
      rccm,
      cnssNumber,
      centreFiscal,
      formeJuridique,
      secteurActivite,
      phone,
      address,
      city,
      role,
    } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    // 1. Vérifier si l'utilisateur existe déjà
    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      return NextResponse.json(
        { error: "USER_ALREADY_EXISTS", message: "Un compte existe déjà avec cet email" },
        { status: 409 }
      );
    }

    // 2. Hasher le mot de passe
    const passwordHash = await bcrypt.hash(password, 10);

    // 3. Créer l'utilisateur réel
    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        name: companyName,
        passwordHash,
        require2fa: role === "CABINET",
      },
    });

    // 4. Provisionner un espace de travail réel, vierge de toute écriture et 100% configuré
    const clientIp = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || undefined;
    const userAgent = req.headers.get("user-agent") || undefined;

    const tenant = await provisionTenant({
      tenantName: companyName,
      ownerUserId: user.id,
      regime,
      pays,
      nif,
      rccm,
      cnssNumber,
      centreFiscal,
      formeJuridique,
      secteurActivite,
      phone,
      address,
      city,
      role,
      ip: clientIp,
      userAgent,
    });

    // 5. Générer le token JWT d'authentification
    const token = await signJwt({
      userId: user.id,
      email: user.email,
      role,
      tenantId: tenant.id,
    });

    await journaliserConnexion(req, { userId: user.id, tenantId: tenant.id, moyen: "INSCRIPTION" });

    return NextResponse.json(
      {
        message: "Espace professionnel configuré avec succès",
        token,
        tenantId: tenant.id,
        require2fa: user.require2fa,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error("[REGISTER_ERROR]", err);
    return NextResponse.json(
      {
        error: "INTERNAL_SERVER_ERROR",
        message: "Erreur lors de la création de l'espace",
      },
      { status: 500 }
    );
  }
}
