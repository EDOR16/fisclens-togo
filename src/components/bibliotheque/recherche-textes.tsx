"use client";

import { BookOpen } from "lucide-react";
import { BarreRecherche, ChoixFiche, type OptionFiche } from "@/components/bibliotheque/choix";

export type TexteAuChoix = { id: string; pays: string; nomPays: string; court: string };
export type GroupeTextes = { famille: string; titre: string; tous: string; textes: TexteAuChoix[] };

const T = {
  fr: { choisir: "Choisir un texte", aide: "La recherche se fait dans le texte choisi.", filtrer: "État ou nom du texte", mots: "Mot ou n° d'article", numero: "N° d'article, ex. 229" },
  en: { choisir: "Choose a text", aide: "The search covers the text you choose.", filtrer: "State or name of the text", mots: "French word or article no.", numero: "Article no., e.g. 229" },
} as const;

/** Le texte consulté, avec le bouton pour en changer, et la barre de recherche. */
export function RechercheTextes({ langue, base, famille, code, q, groupes, detail }: { langue: "fr" | "en"; base: string; famille: string; code: string; q: string; groupes: GroupeTextes[]; detail: string }) {
  const t = T[langue];
  const groupe = groupes.find((g) => g.famille === famille) ?? groupes[0];
  const choisi = groupe.textes.find((x) => x.id === code);

  const adresse = (f: string, id?: string) => {
    if (id && !q) return `${base}/${id}`;
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (id) p.set("code", id);
    else if (f !== "impots") p.set("famille", f);
    const s = p.toString();
    return s ? `${base}?${s}` : base;
  };

  return (
    <div id="recherche" className="max-w-3xl space-y-2">
      <ChoixFiche
        langue={langue}
        titre={t.choisir}
        aide={t.aide}
        filtrer={t.filtrer}
        icone={<BookOpen />}
        pays={choisi?.pays}
        nom={choisi ? `${choisi.nomPays}, ${choisi.court}` : groupe.tous}
        detail={detail}
        choisi={choisi ? choisi.id : `tous-${famille}`}
        groupes={groupes.map((g) => ({
          titre: g.titre,
          options: [
            { id: `tous-${g.famille}`, href: adresse(g.famille), label: g.tous, general: true } as OptionFiche,
            ...g.textes.map((x) => ({ id: x.id, href: adresse(g.famille, x.id), label: x.nomPays, detail: x.court, pays: x.pays })),
          ],
        }))}
      />
      <BarreRecherche langue={langue} action={base} caches={code ? { code } : famille !== "impots" ? { famille } : {}} q={q} mots={t.mots} numero={t.numero} />
    </div>
  );
}
