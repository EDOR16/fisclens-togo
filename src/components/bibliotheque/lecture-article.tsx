"use client";

import * as React from "react";
import Link from "next/link";
import type { Route } from "next";
import { ArrowLeft, Check, Copy, Share2 } from "lucide-react";
import { changerListe, noterLecture, type ArticleGarde } from "@/lib/bibliotheque/mes-articles";
import { BoutonFavori } from "@/components/bibliotheque/mes-articles";

const TAILLES = [15, 17, 20, 24];
const CLE_TAILLE = "fl-textes-taille";

const T = {
  fr: { reduire: "Réduire le texte", agrandir: "Agrandir le texte", copier: "Copier l'article", partager: "Partager l'article", copie: "Article copié", lien: "Lien copié", echec: "Copie refusée par le navigateur" },
  en: { reduire: "Smaller text", agrandir: "Larger text", copier: "Copy the article", partager: "Share the article", copie: "Article copied", lien: "Link copied", echec: "The browser refused to copy" },
} as const;

/** Lecture d'un article : barre d'outils collée en haut, texte à la taille choisie. */
export function LectureArticle({ article, titre, texte, retour, libelleRetour, langue, children }: { article: ArticleGarde; titre: string; texte: string; retour: string; libelleRetour: string; langue: "fr" | "en"; children: React.ReactNode }) {
  const t = T[langue];
  const [taille, setTaille] = React.useState(1);
  const [message, setMessage] = React.useState("");
  const { code, index } = article;
  const courant = React.useRef(article);
  courant.current = article;

  React.useEffect(() => changerListe("historique", (l) => noterLecture(l, courant.current)), [code, index]);
  React.useEffect(() => {
    try {
      const v = window.localStorage.getItem(CLE_TAILLE);
      const i = v === null ? -1 : Number(v);
      if (TAILLES[i]) setTaille(i);
    } catch {
      // Stockage refusé : taille par défaut.
    }
  }, []);
  React.useEffect(() => {
    if (!message) return;
    const m = setTimeout(() => setMessage(""), 2500);
    return () => clearTimeout(m);
  }, [message]);

  const regler = (i: number) => {
    setTaille(i);
    try {
      window.localStorage.setItem(CLE_TAILLE, String(i));
    } catch {
      // Stockage refusé : le réglage vaut pour cette page.
    }
  };
  const copier = async (contenu: string, succes: string) => {
    try {
      await navigator.clipboard.writeText(contenu);
      setMessage(succes);
    } catch {
      setMessage(t.echec);
    }
  };
  const partager = async () => {
    const url = window.location.href;
    if (!navigator.share) return copier(url, t.lien);
    try {
      await navigator.share({ title: titre, url });
    } catch (e) {
      if ((e as Error).name !== "AbortError") await copier(url, t.lien);
    }
  };

  const bouton = "flex h-10 min-w-10 items-center justify-center rounded-lg px-2 font-semibold text-foreground/80 hover:bg-primary/10 hover:text-primary disabled:opacity-35 disabled:hover:bg-transparent";
  return (
    <div className="flex min-h-[calc(100dvh-3.6rem)] flex-col space-y-6" style={{ "--lecture": `${TAILLES[taille]}px` } as React.CSSProperties}>
      <div className="sticky top-[3.3rem] z-20 -mx-4 flex items-center gap-0.5 border-b bg-background px-3 py-1.5">
        <Link href={retour as Route} className="mr-auto flex min-w-0 items-center gap-2 rounded-lg px-1 py-2 text-sm font-medium hover:text-primary">
          <ArrowLeft className="h-4 w-4 shrink-0" /> <span className="truncate">{libelleRetour}</span>
        </Link>
        <button type="button" className={`${bouton} text-sm`} onClick={() => regler(taille - 1)} disabled={taille === 0} aria-label={t.reduire} title={t.reduire}>
          A−
        </button>
        <button type="button" className={`${bouton} text-lg`} onClick={() => regler(taille + 1)} disabled={taille === TAILLES.length - 1} aria-label={t.agrandir} title={t.agrandir}>
          A+
        </button>
        <button type="button" className={bouton} onClick={() => copier(`${titre}\n\n${texte}\n\n${window.location.href}`, t.copie)} aria-label={t.copier} title={t.copier}>
          {message === t.copie ? <Check className="h-5 w-5 text-primary" /> : <Copy className="h-5 w-5" />}
        </button>
        <button type="button" className={bouton} onClick={partager} aria-label={t.partager} title={t.partager}>
          <Share2 className="h-5 w-5" />
        </button>
        <BoutonFavori article={article} langue={langue} />
        <p role="status" className={message ? "absolute right-3 top-full mt-2 rounded-lg bg-foreground px-3 py-2 text-sm text-background" : "sr-only"}>
          {message}
        </p>
      </div>
      {children}
    </div>
  );
}
