// POST /api/v1/auth/logout — efface le cookie de session.
// Le cookie fl_token est httpOnly : le navigateur ne peut pas l'effacer lui-même.
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set("fl_token", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
