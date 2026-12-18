"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import type { Route } from "next";
import { Lock } from "lucide-react";
import { api, ApiException } from "@/lib/api-client";

type Etat<T> = { statut: "chargement" } | { statut: "ok"; data: T } | { statut: "connexion" } | { statut: "abonnement" } | { statut: "erreur"; message: string };

/** Charge un contenu réservé aux abonnés et affiche l'invitation adaptée sinon. */
export function ContenuAbonnes<T>({
  endpoint,
  titre,
  retour,
  apercu,
  langue = "fr",
  children,
}: {
  endpoint: string;
  titre: string;
  retour: string;
  /** Contenu gratuit montré tant que la version complète n'est pas chargée. */
  apercu?: ReactNode;
  langue?: "fr" | "en";
  children: (data: T) => ReactNode;
}) {
  const [etat, setEtat] = useState<Etat<T>>({ statut: "chargement" });

  useEffect(() => {
    let annule = false;
    setEtat({ statut: "chargement" });
    api
      .get<T>(endpoint)
      .then((data) => !annule && setEtat({ statut: "ok", data }))
      .catch((e: unknown) => {
        if (annule) return;
        const s = e instanceof ApiException ? e.status : 0;
        if (s === 401) setEtat({ statut: "connexion" });
        else if (s === 402) setEtat({ statut: "abonnement" });
        else setEtat({ statut: "erreur", message: e instanceof Error ? e.message : langue === "en" ? "Could not load" : "Chargement impossible" });
      });
    return () => {
      annule = true;
    };
  }, [endpoint, langue]);

  const en = langue === "en";

  if (etat.statut === "ok") return <>{children(etat.data)}</>;
  if (etat.statut === "chargement") return apercu ? <>{apercu}</> : <p className="text-sm text-muted-foreground">{en ? "Loading…" : "Chargement…"}</p>;
  if (etat.statut === "erreur") return <p className="text-sm text-destructive">{etat.message}</p>;

  return (
    <>
    {apercu}
    <div className="mt-3 rounded-lg border border-dashed p-6 text-center">
      <Lock className="mx-auto h-6 w-6 text-muted-foreground" />
      <p className="mt-2 font-medium">{titre}{en ? ": for subscribers only" : " : réservé aux abonnés"}</p>
      {etat.statut === "connexion" && en ? (
        <p className="mt-1 text-sm text-muted-foreground">
          <Link href={`/login?redirect=${encodeURIComponent(retour)}` as Route} className="underline">
            Sign in
          </Link>{" "}
          or{" "}
          <Link href="/register" className="underline">
            create an account
          </Link>{" "}
          to subscribe.
        </p>
      ) : etat.statut === "abonnement" && en ? (
        <p className="mt-1 text-sm text-muted-foreground">
          Your account has no active subscription.{" "}
          <Link href="/parametres/abonnement" className="underline">
            Subscribe
          </Link>
        </p>
      ) : etat.statut === "connexion" ? (
        <p className="mt-1 text-sm text-muted-foreground">
          <Link href={`/login?redirect=${encodeURIComponent(retour)}` as Route} className="underline">
            Connectez-vous
          </Link>{" "}
          ou{" "}
          <Link href="/register" className="underline">
            créez un compte
          </Link>{" "}
          pour vous abonner.
        </p>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">
          Votre compte n&apos;a pas d&apos;abonnement actif.{" "}
          <Link href="/parametres/abonnement" className="underline">
            S&apos;abonner
          </Link>
        </p>
      )}
    </div>
    </>
  );
}
