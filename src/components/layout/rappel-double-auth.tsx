"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

const PAGE_SECURITE = "/parametres/securite";

/** Rappel affiché tant qu'un compte Cabinet n'a pas configuré sa double authentification. */
export function RappelDoubleAuth() {
  const { user } = useAuth();
  const pathname = usePathname();
  if (user?.doubleAuth !== "A_CONFIGURER" || pathname === PAGE_SECURITE) return null;

  return (
    <p role="status" className="border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm">
      La double authentification est obligatoire pour votre compte.{" "}
      <Link href={PAGE_SECURITE} className="font-semibold underline underline-offset-2">La configurer</Link>
    </p>
  );
}
