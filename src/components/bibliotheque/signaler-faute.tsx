"use client";

import * as React from "react";
import { Flag } from "lucide-react";
import { api } from "@/lib/api-client";
import { MESSAGE_MAX, PASSAGE_MAX, motTouche } from "@/lib/bibliotheque/signalements";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FENETRE_CHOIX } from "@/components/bibliotheque/choix";
import { BOUTON_SECONDAIRE } from "@/components/bibliotheque/elements";

const T = {
  fr: {
    bouton: "Signaler une faute",
    consigne: "Touchez le mot fautif",
    sansMot: "Autre problème",
    annuler: "Annuler",
    titre: "Signaler une faute",
    aide: "Une personne compare votre signalement au document officiel avant toute correction.",
    passage: "Passage concerné",
    message: "Que faut-il lire, ou quel est le problème ?",
    exemple: "Ex. : il faut lire 18 %, le texte affiche 8 %.",
    envoyer: "Envoyer",
    envoi: "Envoi…",
    prive: "Ni votre nom ni votre adresse ne sont enregistrés.",
    merci: "Signalement envoyé. Merci.",
    echec: "Le signalement n'est pas parti. Vérifiez votre connexion, puis réessayez.",
  },
  en: {
    bouton: "Report a mistake",
    consigne: "Tap the wrong word",
    sansMot: "Another problem",
    annuler: "Cancel",
    titre: "Report a mistake",
    aide: "Someone checks your report against the official document before any correction.",
    passage: "Passage concerned",
    message: "What should it say, or what is the problem?",
    exemple: "E.g. it should read 18%, the text shows 8%.",
    envoyer: "Send",
    envoi: "Sending…",
    prive: "Neither your name nor your address is recorded.",
    merci: "Report sent. Thank you.",
    echec: "The report was not sent. Check your connection, then try again.",
  },
} as const;

type DocumentAvecCurseur = Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };

/** Nœud de texte et position sous le doigt ou la souris. */
function curseur(x: number, y: number): { noeud: Node; position: number } | null {
  const d = document as DocumentAvecCurseur;
  const p = d.caretPositionFromPoint?.(x, y);
  if (p) return { noeud: p.offsetNode, position: p.offset };
  const r = document.caretRangeFromPoint?.(x, y);
  return r ? { noeud: r.startContainer, position: r.startOffset } : null;
}

/** Bouton sous l'article : on touche le mot fautif dans le texte `cible`, puis on dit ce qui ne va pas. */
export function SignalerFaute({ langue, code, index, cible }: { langue: "fr" | "en"; code: string; index: number; cible: string }) {
  const t = T[langue];
  const [choix, setChoix] = React.useState(false);
  const [ouvert, setOuvert] = React.useState(false);
  const [passage, setPassage] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [site, setSite] = React.useState("");
  const [etat, setEtat] = React.useState<"" | "envoi" | "merci" | "echec">("");

  const ouvrir = (texte: string) => {
    setPassage(texte.slice(0, PASSAGE_MAX));
    setChoix(false);
    setEtat("");
    setOuvert(true);
  };

  const commencer = () => {
    setEtat("");
    const article = document.getElementById(cible);
    // Un passage déjà sélectionné dans l'article est repris tel quel.
    const s = window.getSelection();
    const texte = s && !s.isCollapsed && article?.contains(s.anchorNode) ? s.toString().replace(/\s+/g, " ").trim() : "";
    if (texte) return ouvrir(texte);
    setChoix(true);
    // Le texte est au-dessus du bouton : on le ramène à l'écran s'il en est sorti.
    if (article && article.getBoundingClientRect().bottom < 160) article.scrollIntoView({ block: "end" });
  };

  React.useEffect(() => {
    if (!choix) return;
    const article = document.getElementById(cible);
    if (!article) return;
    const toucher = (e: MouseEvent) => {
      const c = curseur(e.clientX, e.clientY);
      if (!c || c.noeud.nodeType !== Node.TEXT_NODE || !article.contains(c.noeud)) return;
      const m = motTouche(c.noeud.textContent ?? "", c.position);
      if (m) ouvrir(`« ${m.mot} » : ${m.passage}`);
    };
    const touche = (e: KeyboardEvent) => e.key === "Escape" && setChoix(false);
    article.classList.add("cursor-crosshair", "ring-2", "ring-primary");
    article.addEventListener("click", toucher);
    document.addEventListener("keydown", touche);
    return () => {
      article.classList.remove("cursor-crosshair", "ring-2", "ring-primary");
      article.removeEventListener("click", toucher);
      document.removeEventListener("keydown", touche);
    };
  }, [choix, cible]);

  React.useEffect(() => {
    if (etat !== "merci") return;
    const m = setTimeout(() => setEtat(""), 6000);
    return () => clearTimeout(m);
  }, [etat]);

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setEtat("envoi");
    try {
      await api.post("/bibliotheque/signalements", { code, index, passage, message, site });
      setMessage("");
      setOuvert(false);
      setEtat("merci");
    } catch {
      setEtat("echec");
    }
  };

  const champ = "w-full rounded-lg border bg-background px-3 py-2.5 text-base sm:text-sm";
  return (
    <>
      <button type="button" onClick={commencer} className={`${BOUTON_SECONDAIRE} text-foreground`}>
        <Flag className="h-4 w-4" /> {t.bouton}
      </button>
      <p role="status" className={etat === "merci" ? "basis-full font-medium text-primary" : "sr-only"}>
        {etat === "merci" ? t.merci : ""}
      </p>
      {choix && (
        <div role="status" className="fixed inset-x-0 bottom-0 z-40 border-t bg-foreground text-background">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 text-sm">
            <p className="basis-full text-base font-medium sm:flex-1 sm:basis-auto">{t.consigne}</p>
            <button type="button" onClick={() => ouvrir("")} className="min-h-10 flex-1 rounded-lg border border-background/40 px-3 font-medium sm:flex-none">
              {t.sansMot}
            </button>
            <button type="button" onClick={() => setChoix(false)} className="min-h-10 flex-1 rounded-lg border border-background/40 px-3 font-medium sm:flex-none">
              {t.annuler}
            </button>
          </div>
        </div>
      )}
      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent className={FENETRE_CHOIX}>
          <div className="pr-6">
            <DialogTitle className="text-lg font-semibold">{t.titre}</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">{t.aide}</DialogDescription>
          </div>
          <form onSubmit={envoyer} className="min-h-0 space-y-3 overflow-y-auto text-sm">
            {passage && (
              <div className="space-y-1">
                <p className="font-medium">{t.passage}</p>
                <p className="rounded-lg bg-secondary px-3 py-2" lang="fr">
                  {passage}
                </p>
              </div>
            )}
            <label className="block space-y-1">
              <span className="font-medium">{t.message}</span>
              <textarea value={message} onChange={(e) => setMessage(e.target.value)} required minLength={3} maxLength={MESSAGE_MAX} rows={4} placeholder={t.exemple} className={champ} />
            </label>
            <input value={site} onChange={(e) => setSite(e.target.value)} name="site" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0" />
            {etat === "echec" && (
              <p role="alert" className="text-destructive">
                {t.echec}
              </p>
            )}
            <button type="submit" disabled={etat === "envoi"} className="min-h-11 w-full rounded-lg bg-primary px-3 font-medium text-primary-foreground disabled:opacity-60">
              {etat === "envoi" ? t.envoi : t.envoyer}
            </button>
            <p className="text-xs text-muted-foreground">{t.prive}</p>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
