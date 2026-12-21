"use client";

import * as React from "react";
import Link from "next/link";
import type { Route } from "next";
import { BookOpen, Check, ChevronsUpDown, Search } from "lucide-react";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type TexteAuChoix = { id: string; pays: string; nomPays: string; court: string };
export type GroupeTextes = { famille: string; titre: string; tous: string; textes: TexteAuChoix[] };

const T = {
  fr: {
    changer: "Changer",
    choisir: "Choisir un texte",
    aide: "La recherche se fait dans le texte choisi.",
    filtrer: "État ou nom du texte",
    aucun: "Aucun texte ne correspond.",
    mots: "Mot ou n° d'article",
    numero: "N° d'article, ex. 229",
    modeNumero: "Clavier numérique",
    chercher: "Chercher",
  },
  en: {
    changer: "Change",
    choisir: "Choose a text",
    aide: "The search covers the text you choose.",
    filtrer: "State or name of the text",
    aucun: "No text matches.",
    mots: "French word or article no.",
    numero: "Article no., e.g. 229",
    modeNumero: "Number keypad",
    chercher: "Search",
  },
} as const;

const normaliser = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Le texte consulté, avec le bouton pour en changer, et la barre de recherche. */
export function RechercheTextes({ langue, base, famille, code, q, groupes, detail }: { langue: "fr" | "en"; base: string; famille: string; code: string; q: string; groupes: GroupeTextes[]; detail: string }) {
  const t = T[langue];
  const [filtre, setFiltre] = React.useState("");
  const [ouvert, setOuvert] = React.useState(false);
  const [numero, setNumero] = React.useState(false);
  const champ = React.useRef<HTMLInputElement>(null);
  const groupe = groupes.find((g) => g.famille === famille) ?? groupes[0];
  const choisi = groupe.textes.find((x) => x.id === code);

  // « Recherche », dans la barre du bas, mène à #recherche : le champ est prêt à la saisie.
  React.useEffect(() => {
    const viser = () => window.location.hash === "#recherche" && champ.current?.focus();
    const clic = (e: MouseEvent) => (e.target as HTMLElement).closest?.('a[href$="#recherche"]') && champ.current?.focus();
    viser();
    window.addEventListener("hashchange", viser);
    document.addEventListener("click", clic);
    return () => {
      window.removeEventListener("hashchange", viser);
      document.removeEventListener("click", clic);
    };
  }, []);

  const adresse = (f: string, id?: string) => {
    if (id && !q) return `${base}/${id}`;
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (id) p.set("code", id);
    else if (f !== "impots") p.set("famille", f);
    const s = p.toString();
    return s ? `${base}?${s}` : base;
  };

  const n = normaliser(filtre.trim());
  const visibles = groupes
    .map((g) => ({ ...g, textes: n ? g.textes.filter((x) => normaliser(`${x.nomPays} ${x.court}`).includes(n)) : g.textes }))
    .filter((g) => g.textes.length > 0);
  const ligne = "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm";

  return (
    <div id="recherche" className="max-w-3xl space-y-2">
      <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
        {choisi ? (
          <DrapeauPays code={choisi.pays} className="h-6 w-9 shrink-0 rounded-sm" />
        ) : (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BookOpen className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-snug">{choisi ? `${choisi.nomPays}, ${choisi.court}` : groupe.tous}</p>
          <p className="text-xs text-muted-foreground">{detail}</p>
        </div>
        <Dialog open={ouvert} onOpenChange={setOuvert}>
          <DialogTrigger className="flex min-h-10 shrink-0 items-center gap-1 rounded-lg bg-secondary px-3 text-sm font-medium hover:bg-accent">
            {t.changer} <ChevronsUpDown className="h-3.5 w-3.5" />
          </DialogTrigger>
          <DialogContent className="bottom-0 top-auto flex max-h-[85dvh] translate-y-0 flex-col gap-3 rounded-t-2xl p-4 sm:bottom-auto sm:top-[50%] sm:translate-y-[-50%] sm:rounded-2xl">
            <div>
              <DialogTitle className="text-lg font-semibold">{t.choisir}</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">{t.aide}</DialogDescription>
            </div>
            <input value={filtre} onChange={(e) => setFiltre(e.target.value)} placeholder={t.filtrer} aria-label={t.filtrer} className="w-full rounded-lg border bg-background px-3 py-2.5 text-base sm:text-sm" />
            <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
              {visibles.length === 0 && <p className="p-3 text-sm text-muted-foreground">{t.aucun}</p>}
              {visibles.map((g) => (
                <section key={g.famille} className="pb-3">
                  <h3 className="px-3 py-1.5 text-sm font-semibold">{g.titre}</h3>
                  {!n && (
                    <Link href={adresse(g.famille) as Route} onClick={() => setOuvert(false)} className={cn(ligne, "hover:bg-primary/10", !choisi && g.famille === famille && "bg-primary/10 font-medium")}>
                      <BookOpen className="h-4 w-6 text-primary" />
                      <span className="flex-1">{g.tous}</span>
                      {!choisi && g.famille === famille && <Check className="h-4 w-4 text-primary" />}
                    </Link>
                  )}
                  {g.textes.map((x) => (
                    <Link key={x.id} href={adresse(g.famille, x.id) as Route} prefetch={false} onClick={() => setOuvert(false)} className={cn(ligne, "hover:bg-primary/10", x.id === code && "bg-primary/10 font-medium")}>
                      <DrapeauPays code={x.pays} className="h-4 w-6 rounded-sm" />
                      <span className="flex-1">
                        {x.nomPays} <span className="font-normal text-muted-foreground">{x.court}</span>
                      </span>
                      {x.id === code && <Check className="h-4 w-4 text-primary" />}
                    </Link>
                  ))}
                </section>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <form method="get" action={base} role="search" className="flex items-center gap-1 rounded-xl border bg-card p-1.5 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
        {code ? <input type="hidden" name="code" value={code} /> : famille !== "impots" && <input type="hidden" name="famille" value={famille} />}
        <input
          ref={champ}
          key={`${code}-${famille}-${q}`}
          name="q"
          defaultValue={q}
          required
          maxLength={120}
          autoComplete="off"
          inputMode={numero ? "numeric" : "text"}
          placeholder={numero ? t.numero : t.mots}
          aria-label={numero ? t.numero : t.mots}
          className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted-foreground"
        />
        <button
          type="button"
          aria-pressed={numero}
          title={t.modeNumero}
          aria-label={t.modeNumero}
          onClick={() => {
            setNumero((x) => !x);
            champ.current?.focus();
          }}
          className={cn("h-10 rounded-lg px-3 text-sm font-medium", numero ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary")}
        >
          N°
        </button>
        <button type="submit" aria-label={t.chercher} className="flex h-10 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">
          <Search className="h-4 w-4" /> <span className="hidden sm:inline">{t.chercher}</span>
        </button>
      </form>
    </div>
  );
}
