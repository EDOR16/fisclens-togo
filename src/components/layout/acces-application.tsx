"use client";

import { useEffect } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";

/**
 * N'affiche le menu et les pages qu'une fois le compte reconnu. Sans cette
 * attente, le menu client complet et les chiffres d'un dossier apparaissaient
 * à la place de l'espace du propriétaire.
 */
export function AccesApplication({ children }: { children: React.ReactNode }) {
  const { user, isLoading, erreurSession, refreshSession, logout } = useAuth();
  const horsSession = !user && !isLoading && !erreurSession;

  useEffect(() => {
    if (!horsSession) return;
    // Le cookie de session n'est effaçable que par le serveur.
    void fetch("/api/v1/auth/logout", { method: "POST" })
      .catch(() => undefined)
      .then(() => window.location.replace("/login"));
  }, [horsSession]);

  if (user) return <>{children}</>;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      {erreurSession && !isLoading ? (
        <div role="alert" className="max-w-sm space-y-4 text-center">
          <h1 className="font-display text-xl font-semibold">Votre compte n&apos;a pas pu être chargé</h1>
          <p className="text-sm text-muted-foreground">Vérifiez votre connexion internet, puis réessayez.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => void refreshSession()}>
              <RefreshCw className="h-4 w-4" /> Réessayer
            </Button>
            <Button variant="outline" onClick={logout}>Se reconnecter</Button>
          </div>
        </div>
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {horsSession ? "Retour à la connexion…" : "Ouverture de votre espace…"}
        </p>
      )}
    </main>
  );
}
