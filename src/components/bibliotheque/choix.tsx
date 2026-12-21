"use client";

import * as React from "react";
import Link from "next/link";
import type { Route } from "next";
import { Check, ChevronsUpDown, Lock, Search } from "lucide-react";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Langue = "fr" | "en";
/** `general` : l'option « tout », masquée dès que l'on filtre la liste. */
export type OptionFiche = { id: string; href: string; label: string; detail?: string; pays?: string; general?: boolean; verrou?: boolean };
export type GroupeFiches = { titre?: string; options: OptionFiche[] };

const T = {
  fr: { changer: "Changer", aucun: "Rien ne correspond.", chercher: "Chercher", modeNumero: "Clavier numérique" },
  en: { changer: "Change", aucun: "Nothing matches.", chercher: "Search", modeNumero: "Number keypad" },
} as const;

const normaliser = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Fenêtre de choix : en bas de l'écran sur téléphone, au milieu sur ordinateur. */
export const FENETRE_CHOIX = "bottom-0 top-auto flex max-h-[85dvh] translate-y-0 flex-col gap-3 rounded-t-2xl p-4 sm:bottom-auto sm:top-[50%] sm:translate-y-[-50%] sm:rounded-2xl";
export const BOUTON_CHOIX = "flex min-h-10 shrink-0 items-center gap-1 rounded-lg bg-secondary px-3 text-sm font-medium hover:bg-accent";
export const CHAMP_FILTRE = "w-full rounded-lg border bg-background px-3 py-2.5 text-base sm:text-sm";
const LIGNE = "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm";

type Selecteur = { langue: Langue; titre: string; aide?: string; filtrer: string; choisi: string; groupes: GroupeFiches[]; icone?: React.ReactNode };

/** Bouton « Changer » et sa liste, avec un filtre. */
export function SelecteurFiche({ langue, titre, aide, filtrer, choisi, groupes, icone }: Selecteur) {
  const t = T[langue];
  const [filtre, setFiltre] = React.useState("");
  const [ouvert, setOuvert] = React.useState(false);
  const n = normaliser(filtre.trim());
  const visibles = groupes
    .map((g) => ({ ...g, options: n ? g.options.filter((o) => !o.general && normaliser(`${o.label} ${o.detail ?? ""}`).includes(n)) : g.options }))
    .filter((g) => g.options.length > 0);
  return (
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      <DialogTrigger className={BOUTON_CHOIX}>
        {t.changer} <ChevronsUpDown className="h-3.5 w-3.5" />
      </DialogTrigger>
      <DialogContent className={FENETRE_CHOIX}>
        <div>
          <DialogTitle className="text-lg font-semibold">{titre}</DialogTitle>
          <DialogDescription className={aide ? "text-sm text-muted-foreground" : "sr-only"}>{aide ?? titre}</DialogDescription>
        </div>
        <input value={filtre} onChange={(e) => setFiltre(e.target.value)} placeholder={filtrer} aria-label={filtrer} className={CHAMP_FILTRE} />
        <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
          {visibles.length === 0 && <p className="p-3 text-sm text-muted-foreground">{t.aucun}</p>}
          {visibles.map((g, i) => (
            <section key={g.titre ?? i} className="pb-3">
              {g.titre && <h3 className="px-3 py-1.5 text-sm font-semibold">{g.titre}</h3>}
              {g.options.map((o) => (
                <Link
                  key={o.id}
                  href={o.href as Route}
                  prefetch={false}
                  onClick={() => setOuvert(false)}
                  aria-current={o.id === choisi ? "true" : undefined}
                  className={cn(LIGNE, "hover:bg-primary/10", o.id === choisi && "bg-primary/10 font-medium")}
                >
                  {o.pays ? (
                    <DrapeauPays code={o.pays} className="h-4 w-6 shrink-0 rounded-sm" />
                  ) : (
                    icone && <span className="flex w-6 shrink-0 justify-center text-primary [&_svg]:h-4 [&_svg]:w-4">{icone}</span>
                  )}
                  <span className="min-w-0 flex-1">
                    {o.label} {o.detail && <span className="font-normal text-muted-foreground">{o.detail}</span>}
                  </span>
                  {o.verrou && <Lock className="h-3.5 w-3.5 text-muted-foreground" />}
                  {o.id === choisi && <Check className="h-4 w-4 shrink-0 text-primary" />}
                </Link>
              ))}
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Carte « ce que l'on consulte » : drapeau ou icône, nom, précision, et un bouton à droite. */
export function CarteChoix({ pays, icone, nom, detail, children }: { pays?: string; icone?: React.ReactNode; nom: string; detail?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
      {pays ? (
        <DrapeauPays code={pays} className="h-6 w-9 shrink-0 rounded-sm" />
      ) : (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:h-5 [&_svg]:w-5">{icone}</span>
      )}
      <div className="min-w-0 flex-1">
        <p className="font-medium leading-snug">{nom}</p>
        {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
      </div>
      {children}
    </div>
  );
}

/** La carte et son sélecteur, réunis. */
export function ChoixFiche({ nom, detail, pays, ...s }: Selecteur & { nom: string; detail?: React.ReactNode; pays?: string }) {
  return (
    <CarteChoix pays={pays} icone={s.icone} nom={nom} detail={detail}>
      <SelecteurFiche {...s} />
    </CarteChoix>
  );
}

/** Barre de recherche ; `numero` ajoute le bouton « N° » qui demande le clavier à chiffres. */
export function BarreRecherche({ langue, action, caches = {}, q, mots, numero: texteNumero }: { langue: Langue; action: string; caches?: Record<string, string>; q: string; mots: string; numero?: string }) {
  const t = T[langue];
  const [numero, setNumero] = React.useState(false);
  const champ = React.useRef<HTMLInputElement>(null);

  // Un lien vers #recherche mène ici : le champ est prêt à la saisie.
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

  const invite = numero && texteNumero ? texteNumero : mots;
  return (
    <form method="get" action={action} role="search" className="flex items-center gap-1 rounded-xl border bg-card p-1.5 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
      {Object.entries(caches).map(([nom, valeur]) => (
        <input key={nom} type="hidden" name={nom} value={valeur} />
      ))}
      <input
        ref={champ}
        key={`${JSON.stringify(caches)}-${q}`}
        name="q"
        defaultValue={q}
        required
        maxLength={120}
        autoComplete="off"
        inputMode={numero ? "numeric" : "text"}
        placeholder={invite}
        aria-label={invite}
        className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted-foreground"
      />
      {texteNumero && (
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
      )}
      <button type="submit" aria-label={t.chercher} className="flex h-10 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">
        <Search className="h-4 w-4" /> <span className="hidden sm:inline">{t.chercher}</span>
      </button>
    </form>
  );
}
