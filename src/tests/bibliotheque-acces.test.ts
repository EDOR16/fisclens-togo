import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { ABONNEMENT_BIBLIOTHEQUE } from "@/lib/bibliotheque/acces";
import { GET as regles } from "@/app/api/v1/bibliotheque/pays/[code]/regles/route";
import { GET as taux } from "@/app/api/v1/bibliotheque/pays/[code]/taux/route";
import { GET as textes } from "@/app/api/v1/bibliotheque/textes/recherche/route";
import { GET as comparer } from "@/app/api/v1/bibliotheque/comparer/route";
import { GET as tarif } from "@/app/api/v1/bibliotheque/douane/tarif/route";

const req = (chemin: string) => new NextRequest(`http://localhost/api/v1/bibliotheque/${chemin}`);

describe("bibliothèque sans compte", () => {
  it("la partie complète est ouverte tant que l'abonnement est suspendu, fermée sinon", async () => {
    const reponses = await Promise.all([
      regles(req("pays/SN/regles"), { params: { code: "SN" } }),
      taux(req("pays/SN/taux"), { params: { code: "SN" } }),
      textes(req("textes/recherche?q=taxe&complet=1&codes=ci-annexe-2026")),
      comparer(req("comparer?theme=IMPOT_SALAIRES")),
      tarif(req("douane/tarif?q=riz&complet=1")),
    ]);
    for (const r of reponses) expect(r.status).toBe(ABONNEMENT_BIBLIOTHEQUE ? 401 : 200);
  });
});
