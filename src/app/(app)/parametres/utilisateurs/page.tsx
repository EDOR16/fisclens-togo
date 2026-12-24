"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, Link2, Loader2, MessageCircle, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, ApiException } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { DUREE_INVITATION_JOURS, LIBELLES_ROLE, ROLES_MEMBRE, type RoleMembre } from "@/lib/membres/regles";
import { formatDate } from "@/lib/utils";

type Membre = { id: string; nom: string; email: string; role: string; depuis: string };
type Invitation = { email: string; role: string; expireLe: string };
type Lien = { email: string; url: string };

const champ = "h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";
const nomRole = (r: string) => LIBELLES_ROLE[r as RoleMembre]?.nom ?? r;
const messageErreur = (e: unknown) => (e instanceof ApiException ? e.message : "Action impossible. Vérifiez votre connexion.");

export default function UtilisateursPage() {
  const { user, currentTenantId } = useAuth();
  const [membres, setMembres] = useState<Membre[] | null>(null);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<RoleMembre>("COMPTABLE");
  const [lien, setLien] = useState<Lien | null>(null);
  const dossier = user?.tenants.find((t) => t.id === currentTenantId)?.name ?? "";
  const autorise = !!user && (user.role === "GERANT" || !!user.isSuperAdmin);

  const charger = useCallback(async () => {
    if (!autorise || !currentTenantId) return;
    try {
      const r = await api.get<{ membres: Membre[]; invitations: Invitation[] }>("/parametres/membres");
      setMembres(r.membres);
      setInvitations(r.invitations);
      setErreur(null);
    } catch (e) {
      setErreur(messageErreur(e));
    }
  }, [autorise, currentTenantId]);

  useEffect(() => {
    setLien(null);
    setMembres(null);
    void charger();
  }, [charger]);

  async function agir(action: () => Promise<unknown>, succes: string) {
    setEnCours(true);
    try {
      await action();
      toast.success(succes);
    } catch (e) {
      toast.error(messageErreur(e));
    } finally {
      await charger();
      setEnCours(false);
    }
  }

  const inviter = (adresse: string, r: RoleMembre) =>
    agir(async () => {
      const { jeton } = await api.post<{ jeton: string }>("/parametres/membres", { email: adresse, role: r });
      setLien({ email: adresse, url: `${window.location.origin}/invitation#${jeton}` });
      setEmail("");
    }, "Lien d'invitation créé");

  function retirer(m: Membre) {
    if (!window.confirm(`Retirer ${m.nom} (${m.email}) du dossier ${dossier} ?\n\nCette personne n'aura plus accès au dossier. Son compte et ses écritures sont conservés.`)) return;
    void agir(() => api.delete(`/parametres/membres/${m.id}`), `${m.nom} n'a plus accès au dossier`);
  }

  async function copier(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Lien copié");
    } catch {
      toast.error("Copie impossible. Sélectionnez le lien et copiez-le.");
    }
  }

  if (user && !autorise) return <p className="text-sm text-muted-foreground">Seul un gérant du dossier peut gérer ses membres.</p>;

  const gerants = membres?.filter((m) => m.role === "GERANT").length ?? 0;
  const texteWhatsapp = lien ? `Bonjour, voici votre lien pour rejoindre le dossier ${dossier} sur FiscLens (valable ${DUREE_INVITATION_JOURS} jours) : ${lien.url}` : "";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Users className="h-5 w-5 text-primary" /> Membres du dossier</h2>
        <p className="text-sm text-muted-foreground">Qui peut ouvrir {dossier || "ce dossier"}, et avec quels droits</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><UserPlus className="h-4 w-4 text-primary" /> Inviter une personne</CardTitle>
          <CardDescription>Vous obtenez un lien personnel à lui envoyer vous-même. FiscLens n&apos;envoie pas d&apos;email.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={(e) => { e.preventDefault(); void inviter(email.trim().toLowerCase(), role); }} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex-1 space-y-1.5 text-sm font-medium">
              Adresse email
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label className="space-y-1.5 text-sm font-medium sm:w-48">
              Rôle
              <select className={`${champ} block w-full`} value={role} onChange={(e) => setRole(e.target.value as RoleMembre)}>
                {ROLES_MEMBRE.map((r) => <option key={r} value={r}>{LIBELLES_ROLE[r].nom}</option>)}
              </select>
            </label>
            <Button type="submit" disabled={enCours}><Link2 className="h-4 w-4" /> Créer le lien</Button>
          </form>
          <p className="text-xs text-muted-foreground">{LIBELLES_ROLE[role].nom} : {LIBELLES_ROLE[role].droits.toLocaleLowerCase("fr")}.</p>

          {lien && (
            <div className="space-y-3 rounded-md border border-success/40 bg-success/10 p-4">
              <p className="text-sm">Lien pour <strong>{lien.email}</strong>. Il sert une seule fois, pendant {DUREE_INVITATION_JOURS} jours. Ne l&apos;envoyez qu&apos;à cette personne.</p>
              <Input readOnly value={lien.url} aria-label="Lien d'invitation" onFocus={(e) => e.target.select()} className="font-mono text-xs" />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => copier(lien.url)}><Copy className="h-4 w-4" /> Copier le lien</Button>
                <Button size="sm" variant="outline" asChild>
                  <a href={`https://wa.me/?text=${encodeURIComponent(texteWhatsapp)}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4" /> Envoyer par WhatsApp</a>
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Membres{membres ? ` (${membres.length})` : ""}</CardTitle></CardHeader>
        <CardContent>
          {erreur ? (
            <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">{erreur}<Button size="sm" variant="outline" onClick={charger}>Réessayer</Button></div>
          ) : !membres ? (
            <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</p>
          ) : (
            <ul className="divide-y divide-border">
              {membres.map((m) => {
                const seulGerant = m.role === "GERANT" && gerants === 1;
                return (
                  <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <div className="min-w-0 flex-1 basis-56">
                      <p className="truncate text-sm font-medium">{m.nom}{m.id === user?.userId ? " (vous)" : ""}</p>
                      <p className="truncate text-xs text-muted-foreground">{m.email}, depuis le {formatDate(m.depuis)}</p>
                      {seulGerant && <p className="text-xs text-muted-foreground">Seul gérant : nommez-en un autre avant de changer ses droits</p>}
                    </div>
                    <select
                      aria-label={`Rôle de ${m.nom}`}
                      className={champ}
                      value={m.role}
                      disabled={enCours || seulGerant}
                      onChange={(e) => {
                        const r = e.target.value as RoleMembre;
                        if (m.id === user?.userId && !window.confirm(`Vous ne pourrez plus gérer les membres. Passer votre rôle à ${nomRole(r)} ?`)) return;
                        void agir(() => api.patch(`/parametres/membres/${m.id}`, { role: r }), `${m.nom} : ${nomRole(r)}`);
                      }}
                    >
                      {!(ROLES_MEMBRE as readonly string[]).includes(m.role) && <option value={m.role}>{m.role}</option>}
                      {ROLES_MEMBRE.map((r) => <option key={r} value={r}>{LIBELLES_ROLE[r].nom}</option>)}
                    </select>
                    <Button variant="ghost" size="icon" aria-label={`Retirer ${m.nom} du dossier`} title="Retirer du dossier" disabled={enCours || seulGerant} onClick={() => retirer(m)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {invitations.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Invitations en attente ({invitations.length})</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {invitations.map((i) => (
                <li key={i.email} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="truncate text-sm font-medium">{i.email}</p>
                    <p className="text-xs text-muted-foreground">{nomRole(i.role)}, valable jusqu&apos;au {formatDate(i.expireLe)}</p>
                  </div>
                  <Button size="sm" variant="outline" disabled={enCours} onClick={() => inviter(i.email, i.role as RoleMembre)}>Nouveau lien</Button>
                  <Button size="sm" variant="ghost" disabled={enCours} onClick={() => { if (lien?.email === i.email) setLien(null); void agir(() => api.post("/parametres/membres", { annuler: i.email }), "Invitation annulée"); }}>Annuler</Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
