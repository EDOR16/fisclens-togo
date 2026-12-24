"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiException } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { MOT_DE_PASSE_MIN } from "@/lib/auth/reinitialisation";
import { LIBELLES_ROLE, type RoleMembre } from "@/lib/membres/regles";

type Invitation = { dossier: string; email: string; role: RoleMembre; compteExistant: boolean };

export default function InvitationPage() {
  const { user, isLoading } = useAuth();
  const [jeton, setJeton] = useState("");
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [nom, setNom] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [voir, setVoir] = useState(false);
  const [conditions, setConditions] = useState(false);

  useEffect(() => {
    // Le jeton est après « # » : le navigateur ne l'envoie pas au serveur en ouvrant la page.
    const lu = window.location.hash.slice(1);
    setJeton(lu);
    if (!lu) return setErreur("Ce lien est incomplet. Copiez-le en entier.");
    api
      .post<Invitation>("/invitations", { jeton: lu })
      .then(setInvitation)
      .catch((e) => setErreur(e instanceof ApiException ? e.message : "Impossible de lire l'invitation. Vérifiez votre connexion."));
  }, []);

  async function accepter(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    setEnvoi(true);
    try {
      const r = await api.post<{ tenantId: string; token?: string }>("/invitations", {
        jeton,
        accepter: true,
        ...(invitation?.compteExistant ? {} : { nom, motDePasse, conditions }),
      });
      if (r.token) localStorage.setItem("fl_token", r.token);
      localStorage.setItem("fl_tenant_id", r.tenantId);
      window.location.href = "/dashboard";
    } catch (e) {
      setErreur(e instanceof ApiException ? e.message : "Une erreur est survenue. Réessayez.");
      setEnvoi(false);
    }
  }

  const bonCompte = !!user && user.email.toLowerCase() === invitation?.email;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      <div className="w-full max-w-md space-y-5 rounded-xl border border-border bg-card p-6 shadow-sm">
        <p className="font-display text-lg font-semibold">FiscLens</p>

        {!invitation && !erreur && (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Lecture de l&apos;invitation…</p>
        )}

        {invitation && (
          <div className="space-y-1">
            <h1 className="font-display text-xl font-semibold">Rejoindre {invitation.dossier}</h1>
            <p className="text-sm text-muted-foreground">
              Invitation pour <strong className="text-foreground">{invitation.email}</strong>. Rôle : {LIBELLES_ROLE[invitation.role].nom}. {LIBELLES_ROLE[invitation.role].droits}.
            </p>
          </div>
        )}

        {erreur && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{erreur}</p>}

        {invitation && !isLoading && invitation.compteExistant && !bonCompte && (
          <div className="space-y-3 text-sm">
            <p>
              {user ? `Vous êtes connecté avec ${user.email}. ` : ""}Un compte existe déjà pour {invitation.email} : connectez-vous avec cette adresse, puis rouvrez ce lien si la page ne revient pas ici.
            </p>
            <Button className="w-full" onClick={() => (window.location.href = `/login?redirect=${encodeURIComponent(`/invitation#${jeton}`)}`)}>Se connecter</Button>
          </div>
        )}

        {invitation && !isLoading && (!invitation.compteExistant || bonCompte) && (
          <form onSubmit={accepter} className="space-y-4">
            {!invitation.compteExistant && (
              <>
                <label className="block space-y-1 text-sm font-medium">
                  Votre nom
                  <Input value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="name" minLength={2} maxLength={120} required />
                </label>
                <label className="block space-y-1 text-sm font-medium">
                  Choisissez un mot de passe
                  <Input type={voir ? "text" : "password"} value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} autoComplete="new-password" minLength={MOT_DE_PASSE_MIN} required />
                  <span className="block text-xs font-normal text-muted-foreground">{MOT_DE_PASSE_MIN} caractères au minimum</span>
                </label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={voir} onChange={(e) => setVoir(e.target.checked)} /> Afficher le mot de passe</label>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={conditions} onChange={(e) => setConditions(e.target.checked)} required />
                  J&apos;accepte les conditions générales d&apos;utilisation et la politique de confidentialité
                </label>
              </>
            )}
            <Button type="submit" className="w-full" disabled={envoi}>
              {envoi && <Loader2 className="h-4 w-4 animate-spin" />} {invitation.compteExistant ? "Rejoindre le dossier" : "Créer mon compte et rejoindre"}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
