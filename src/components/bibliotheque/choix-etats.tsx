"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { ChevronsUpDown, Globe } from "lucide-react";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { BOUTON_CHOIX, CarteChoix, FENETRE_CHOIX } from "@/components/bibliotheque/choix";

const T = {
  fr: { changer: "Changer", titre: "États à comparer", aide: "Sans aucun État coché, tous sont comparés.", tous: "Tous les États", effacer: "Tout décocher", voir: "Comparer", n: (n: number) => (n === 1 ? "1 État comparé" : `${n} États comparés`) },
  en: { changer: "Change", titre: "States to compare", aide: "With no State ticked, all of them are compared.", tous: "All States", effacer: "Untick all", voir: "Compare", n: (n: number) => (n === 1 ? "1 State compared" : `${n} States compared`) },
} as const;

/** Choix de plusieurs États, dans la même fenêtre que les autres choix. */
export function ChoixEtats({ langue, base, theme, etats, choisis }: { langue: "fr" | "en"; base: string; theme: string; etats: Array<{ code: string; nom: string }>; choisis: string[] }) {
  const t = T[langue];
  const router = useRouter();
  const [ouvert, setOuvert] = React.useState(false);
  const [coches, setCoches] = React.useState<string[]>(choisis);
  const noms = etats.filter((e) => choisis.includes(e.code)).map((e) => e.nom);

  const comparer = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams({ theme });
    if (coches.length) p.set("pays", coches.join(","));
    setOuvert(false);
    router.push(`${base}?${p.toString()}` as Route);
  };
  return (
    <CarteChoix icone={<Globe />} nom={noms.length ? noms.join(", ") : t.tous} detail={t.n(noms.length || etats.length)}>
      <Dialog
        open={ouvert}
        onOpenChange={(o) => {
          setCoches(choisis);
          setOuvert(o);
        }}
      >
        <DialogTrigger className={BOUTON_CHOIX}>
          {t.changer} <ChevronsUpDown className="h-3.5 w-3.5" />
        </DialogTrigger>
        <DialogContent className={FENETRE_CHOIX}>
          <div>
            <DialogTitle className="text-lg font-semibold">{t.titre}</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">{t.aide}</DialogDescription>
          </div>
          <form onSubmit={comparer} className="flex min-h-0 flex-1 flex-col gap-3">
            <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
              {etats.map((e) => (
                <label key={e.code} className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-primary/10 has-[:checked]:bg-primary/10 has-[:checked]:font-medium">
                  <DrapeauPays code={e.code} className="h-4 w-6 rounded-sm" />
                  <span className="flex-1">{e.nom}</span>
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-primary"
                    checked={coches.includes(e.code)}
                    onChange={() => setCoches((c) => (c.includes(e.code) ? c.filter((x) => x !== e.code) : [...c, e.code]))}
                  />
                </label>
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setCoches([])} disabled={coches.length === 0} className="min-h-11 flex-1 rounded-lg bg-secondary px-3 text-sm font-medium hover:bg-accent disabled:opacity-50">
                {t.effacer}
              </button>
              <button type="submit" className="min-h-11 flex-1 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">
                {t.voir}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </CarteChoix>
  );
}
