"use client";

import * as React from "react";
import Link from "next/link";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, ChevronRight, Menu, Search, X } from "lucide-react";
import { ABONNEMENT_BIBLIOTHEQUE } from "@/lib/bibliotheque/acces";
import { DrapeauPays } from "@/components/ui/selecteur-pays";
import { cn } from "@/lib/utils";

export type Langue = "fr" | "en";
export type EtatNav = { code: string; nom: string; zone: string };

/** Rubriques de la bibliothèque, dans les deux langues (même ordre, mêmes pages). */
const RUBRIQUES: Record<Langue, Array<{ seg: string; label: string }>> = {
  fr: [
    { seg: "", label: "États" },
    { seg: "comparer", label: "Comparer" },
    { seg: "impots", label: "Impôts" },
    { seg: "textes", label: "Textes" },
    { seg: "douane", label: "Douane" },
  ],
  en: [
    { seg: "", label: "States" },
    { seg: "compare", label: "Compare" },
    { seg: "taxes", label: "Taxes" },
    { seg: "texts", label: "Texts" },
    { seg: "customs", label: "Customs" },
  ],
};

const RACINE: Record<Langue, string> = { fr: "/bibliotheque", en: "/library" };

const TEXTES = {
  fr: {
    titre: "Bibliothèque fiscale",
    chercher: "Aller à un État",
    placeholder: "Nom ou code de l'État…",
    aucun: "Aucun État ne correspond.",
    autreLangue: "English",
    connexion: "Se connecter",
    abonnement: "S'abonner",
    menu: "Menu",
    accueil: "Bibliothèque",
  },
  en: {
    titre: "Tax Library",
    chercher: "Go to a State",
    placeholder: "State name or code…",
    aucun: "No State matches.",
    autreLangue: "Français",
    connexion: "Sign in",
    abonnement: "Subscribe",
    menu: "Menu",
    accueil: "Library",
  },
} as const;

/** Page équivalente dans l'autre langue : /bibliotheque/comparer ↔ /library/compare, etc. */
export function pageAutreLangue(chemin: string, langue: Langue): string {
  const cible: Langue = langue === "fr" ? "en" : "fr";
  const parties = chemin.replace(/^\/+/, "").split("/");
  if (parties[0] !== RACINE[langue].slice(1)) return RACINE[cible];
  const seg = parties[1] ?? "";
  const i = RUBRIQUES[langue].findIndex((r) => r.seg === seg);
  const reste = parties.slice(2);
  if (i >= 0) return [RACINE[cible], RUBRIQUES[cible][i].seg, ...reste].filter(Boolean).join("/");
  // Fiche pays : le code est le même dans les deux langues.
  return [RACINE[cible], seg, ...reste].filter(Boolean).join("/");
}

function normaliser(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function RechercheEtat({ langue, etats, onChoix }: { langue: Langue; etats: EtatNav[]; onChoix?: () => void }) {
  const t = TEXTES[langue];
  const router = useRouter();
  const [ouvert, setOuvert] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [actif, setActif] = React.useState(0);
  const champ = React.useRef<HTMLInputElement>(null);
  const boite = React.useRef<HTMLDivElement>(null);

  const liste = React.useMemo(() => {
    const n = normaliser(q.trim());
    const tri = [...etats].sort((a, b) => a.nom.localeCompare(b.nom, langue));
    return n ? tri.filter((e) => normaliser(e.nom).includes(n) || e.code.toLowerCase() === n) : tri;
  }, [q, etats, langue]);

  React.useEffect(() => {
    const raccourci = (e: KeyboardEvent) => {
      const cible = e.target as HTMLElement | null;
      const saisie = cible && (cible.tagName === "INPUT" || cible.tagName === "TEXTAREA" || cible.isContentEditable);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !saisie)) {
        e.preventDefault();
        setOuvert(true);
      }
    };
    window.addEventListener("keydown", raccourci);
    return () => window.removeEventListener("keydown", raccourci);
  }, []);

  React.useEffect(() => {
    if (!ouvert) return;
    champ.current?.focus();
    const dehors = (e: MouseEvent) => {
      if (boite.current && !boite.current.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener("mousedown", dehors);
    return () => document.removeEventListener("mousedown", dehors);
  }, [ouvert]);

  React.useEffect(() => setActif(0), [q]);

  const aller = (e: EtatNav) => {
    setOuvert(false);
    setQ("");
    onChoix?.();
    router.push(`${RACINE[langue]}/${e.code.toLowerCase()}` as Route);
  };

  return (
    <div ref={boite} className="relative">
      <button
        type="button"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        className="flex w-full items-center gap-2 rounded-full border border-foreground/10 bg-card/70 px-3 py-1.5 text-sm text-muted-foreground transition hover:border-primary/40 hover:text-foreground md:w-56"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 text-left">{t.chercher}</span>
        <kbd className="hidden rounded border border-foreground/10 px-1.5 text-[10px] font-medium md:inline">/</kbd>
      </button>
      {ouvert && (
        <div className="absolute right-0 z-50 mt-2 w-full min-w-[18rem] overflow-hidden rounded-xl border bg-card shadow-xl ring-1 ring-black/5 animate-in fade-in-0 zoom-in-95 md:w-80">
          <input
            ref={champ}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOuvert(false);
              else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActif((a) => Math.min(a + 1, liste.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActif((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter" && liste[actif]) aller(liste[actif]);
            }}
            placeholder={t.placeholder}
            aria-label={t.chercher}
            className="w-full border-b bg-transparent px-4 py-3 text-sm outline-none placeholder:text-muted-foreground"
          />
          <ul className="max-h-80 overflow-y-auto p-1" role="listbox">
            {liste.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">{t.aucun}</li>}
            {liste.map((e, i) => (
              <li key={e.code} role="option" aria-selected={i === actif}>
                <button
                  type="button"
                  onMouseEnter={() => setActif(i)}
                  onClick={() => aller(e)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm",
                    i === actif ? "bg-primary/10 text-foreground" : "text-foreground/80",
                  )}
                >
                  <DrapeauPays code={e.code} className="h-4 w-6" />
                  <span className="flex-1">{e.nom}</span>
                  <span className="text-xs text-muted-foreground">{e.zone}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function EnTeteBibliotheque({ langue, etats }: { langue: Langue; etats: EtatNav[] }) {
  const t = TEXTES[langue];
  const chemin = usePathname() ?? RACINE[langue];
  const [menu, setMenu] = React.useState(false);
  const segActif = chemin.replace(/^\/+/, "").split("/")[1] ?? "";
  const estRubrique = RUBRIQUES[langue].some((r) => r.seg === segActif);

  React.useEffect(() => setMenu(false), [chemin]);

  const lien = (r: { seg: string; label: string }, mobile = false) => {
    const actif = r.seg === segActif || (r.seg === "" && !estRubrique);
    return (
      <Link
        key={r.seg}
        href={(r.seg ? `${RACINE[langue]}/${r.seg}` : RACINE[langue]) as Route}
        aria-current={actif ? "page" : undefined}
        className={cn(
          "rounded-full px-3 py-1.5 text-sm transition-colors",
          mobile && "block rounded-lg px-4 py-2.5 text-base",
          actif ? "bg-primary/10 font-medium text-primary" : "text-foreground/75 hover:bg-foreground/5 hover:text-foreground",
        )}
      >
        {r.label}
      </Link>
    );
  };

  const autre = pageAutreLangue(chemin, langue);

  return (
    <header className="sticky top-0 z-40 border-b border-foreground/10 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
        <Link href={RACINE[langue] as Route} className="mr-2 flex shrink-0 items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <BookOpen className="h-4 w-4" />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold">FiscLens</span>
            <span className="block text-xs text-muted-foreground">{t.titre}</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-0.5 lg:flex" aria-label={t.menu}>
          {RUBRIQUES[langue].map((r) => lien(r))}
        </nav>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <RechercheEtat langue={langue} etats={etats} />
          <Link
            href={autre as Route}
            hrefLang={langue === "fr" ? "en" : "fr"}
            className="rounded-full px-2.5 py-1.5 text-sm text-foreground/75 hover:bg-foreground/5 hover:text-foreground"
          >
            {langue === "fr" ? "EN" : "FR"}
          </Link>
          {langue === "fr" && (
            <Link href="/login?redirect=/bibliotheque" className="hidden rounded-full px-3 py-1.5 text-sm text-foreground/75 hover:bg-foreground/5 hover:text-foreground xl:inline">
              {t.connexion}
            </Link>
          )}
          {ABONNEMENT_BIBLIOTHEQUE && (
            <Link href="/register" className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition hover:brightness-110">
              {t.abonnement}
            </Link>
          )}
        </div>
        <button
          type="button"
          onClick={() => setMenu((m) => !m)}
          aria-expanded={menu}
          aria-label={t.menu}
          className="ml-auto rounded-lg p-2 hover:bg-foreground/5 md:ml-2 lg:hidden"
        >
          {menu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {menu && (
        <div className="border-t border-foreground/10 bg-background px-4 pb-4 pt-3 lg:hidden">
          <div className="md:hidden">
            <RechercheEtat langue={langue} etats={etats} onChoix={() => setMenu(false)} />
          </div>
          <nav className="mt-2 space-y-0.5">{RUBRIQUES[langue].map((r) => lien(r, true))}</nav>
          <div className="mt-3 flex items-center gap-2 border-t border-foreground/10 pt-3 md:hidden">
            <Link href={autre as Route} className="rounded-full border px-3 py-1.5 text-sm">
              {t.autreLangue}
            </Link>
            {langue === "fr" && (
              <Link href="/login?redirect=/bibliotheque" className="rounded-full border px-3 py-1.5 text-sm">
                {t.connexion}
              </Link>
            )}
            {ABONNEMENT_BIBLIOTHEQUE && (
              <Link href="/register" className="ml-auto rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground">
                {t.abonnement}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

/** Fil d'Ariane : Bibliothèque › UEMOA › Bénin. */
export function FilAriane({ langue, etapes }: { langue: Langue; etapes: Array<{ label: string; href?: string }> }) {
  return (
    <nav aria-label="Fil d'Ariane" className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
      <Link href={RACINE[langue] as Route} className="hover:text-foreground">
        {TEXTES[langue].accueil}
      </Link>
      {etapes.map((e) => (
        <React.Fragment key={e.label}>
          <ChevronRight className="h-3.5 w-3.5 opacity-60" />
          {e.href ? (
            <Link href={e.href as Route} className="hover:text-foreground">
              {e.label}
            </Link>
          ) : (
            <span className="text-foreground">{e.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

/** Sommaire collant d'une fiche : suit la section lue à l'écran. */
export function SommaireFiche({ sections }: { sections: Array<{ id: string; label: string }> }) {
  const [actif, setActif] = React.useState(sections[0]?.id);
  React.useEffect(() => {
    const obs = new IntersectionObserver(
      (entrees) => {
        const visible = entrees.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActif(visible.target.id);
      },
      { rootMargin: "-120px 0px -60% 0px" },
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [sections]);
  return (
    <nav className="sticky top-[57px] z-30 -mx-4 overflow-x-auto border-b border-foreground/10 bg-background/85 px-4 backdrop-blur">
      <ul className="flex gap-1 py-2">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              className={cn(
                "block whitespace-nowrap rounded-full px-3 py-1 text-sm transition-colors",
                actif === s.id ? "bg-foreground text-background" : "text-foreground/70 hover:bg-foreground/5 hover:text-foreground",
              )}
            >
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
