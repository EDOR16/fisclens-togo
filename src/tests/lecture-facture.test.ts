import { describe, expect, it } from "vitest";
import { lireDate, lireFacture, lireMontant, texteDepuisMots } from "@/lib/factures/lecture-facture";
import { analyserFacture, generateSyscohadaProposal, parseInvoiceFromText } from "@/lib/server/ocr-invoice";

const J = "2026-12-29";
/** Factures fictives, construites d'après les mentions de l'art. 64 du LPF togolais. */
const ACHAT = `
QUINCAILLERIE EXEMPLE SARL                 FACTURE N° 000457
Rue du Commerce, Lomé                      Date : 05/11/2026
NIF : 1000 111 222   RCCM : TG-LOM 2019 B 1234
Tél : 90 00 00 00
Doit : SOCIETE MODELE SARL
NIF : 1000333444
Désignation            Qté     P.U. HT     Montant HT
Ciment CPJ 45 50kg     20      4 500       90 000
Fer à béton 12         10      6 000       60 000
Total HT                                   150 000
TVA 18%                                    27 000
Total TTC                                  177 000
Règlement : espèces
RIB Banque Exemple 00123 45678
`;

describe("Nombres et dates", () => {
  it.each([["1 234 567", 1234567], ["1.234.567", 1234567], ["59 000,00", 59000], ["118000.00", 118000], ["1\u202f000", 1000]])("lit %s", (t, n) => expect(lireMontant(t)).toBe(n));
  it.each(["12 34", "1 2345", "000 250", "abc", ""])("refuse %s", (t) => expect(lireMontant(t)).toBeNull());
  it.each([["05/11/2026", "2026-11-05"], ["5-1-26", "2026-01-05"], ["2026-09-05", "2026-09-05"], ["Lomé, le 1er août 2026", "2026-08-01"], ["12 février 2026", "2026-02-12"], ["3 juillet 2026", "2026-07-03"], ["3 juin 2026", "2026-06-03"]])("lit la date %s", (t, d) => expect(lireDate(t)).toBe(d));
  it("refuse une date impossible", () => expect(lireDate("31/02/2026")).toBeNull());
});

describe("Lecture d'une facture normalisée", () => {
  const f = lireFacture(ACHAT, { nif: "1000333444", nom: "Société Modèle", pays: "TG", aujourdhui: J });
  it("lit les identités et reconnaît un achat par le NIF", () => {
    expect(f).toMatchObject({ sens: "ACHAT", sensOrigine: "NIF" });
    expect(f.emetteur).toEqual({ nom: "QUINCAILLERIE EXEMPLE SARL", nif: "1000111222", rccm: "TG-LOM 2019 B 1234" });
    expect(f.client).toMatchObject({ nom: "SOCIETE MODELE SARL", nif: "1000333444" });
    expect(f.numero.valeur).toBe("000457");
    expect(f.date.valeur).toBe("2026-11-05");
  });
  it("lit les montants, les articles et le règlement", () => {
    expect([f.montantHT, f.montantTVA, f.montantTTC, f.tauxTVA].map((c) => c.valeur)).toEqual([150000, 27000, 177000, 18]);
    expect(f.articles).toEqual([
      { designation: "Ciment CPJ 45 50kg", quantity: 20, puHT: 4500, totalHT: 90000 },
      { designation: "Fer à béton 12", quantity: 10, puHT: 6000, totalHT: 60000 },
    ]);
    expect(f.modePaiement).toBe("ESPECES");
    expect(f.alertes).toEqual([]);
  });
  it("trouve les mentions légales, sauf la vignette, à vérifier à l'œil", () => {
    expect(f.mentions.filter((m) => m.etat !== "PRESENTE").map((m) => m.code)).toEqual(["VIGNETTE"]);
  });
  it("devient une vente quand l'entreprise connectée est l'émetteur", () => {
    const v = parseInvoiceFromText(ACHAT, { nif: "1000111222", aujourdhui: J });
    expect(v).toMatchObject({ type: "VENTE", journal: "VENTES", tiers: "SOCIETE MODELE SARL", nif: "1000333444" });
  });
  it("supporte des colonnes écrasées en espaces simples", () => {
    const g = lireFacture(ACHAT.replace(/ {2,}/g, " "), { nif: "1000333444", aujourdhui: J });
    expect(g.articles.map((a) => a.totalHT)).toEqual([90000, 60000]);
    expect(g.montantTTC.valeur).toBe(177000);
  });
  it("répare les confusions O/0 et l/1 de la lecture optique", () => {
    const g = lireFacture(ACHAT.replace("150 000", "15O OOO").replace("177 000", "l77 000"), { aujourdhui: J });
    expect([g.montantHT.valeur, g.montantTTC.valeur]).toEqual([150000, 177000]);
  });
});

describe("Mises en page variées", () => {
  const lire = (t: string) => lireFacture(t, { aujourdhui: J });
  it("totaux sur une seule ligne", () => {
    const f = lire("EXEMPLE SARL\nFacture n° A-12\n02/12/2026\nTotal HT : 50 000   TVA (18%) : 9 000   TTC : 59 000");
    expect([f.montantHT.valeur, f.montantTVA.valeur, f.montantTTC.valeur]).toEqual([50000, 9000, 59000]);
  });
  it("émetteur et client côte à côte", () => {
    const f = lire("ALPHA SARL        Facturé à : BETA SA\nNIF : 1000111222        NIF : 1000333444\nFacture N° 9 du 02/12/2026\nMontant TTC 1 000");
    expect(f.emetteur).toMatchObject({ nom: "ALPHA SARL", nif: "1000111222" });
    expect(f.client).toMatchObject({ nom: "BETA SA", nif: "1000333444" });
  });
  it("quantité en tête de ligne et désignation contenant un mot proche de chiffres", () => {
    const f = lire("EXEMPLE SARL\nFacture N° 9\n02/12/2026\n3   BOIS 20 mm   20 000   60 000\nNet à payer 60 000");
    expect(f.articles).toEqual([{ designation: "BOIS 20 mm", quantity: 3, puHT: 20000, totalHT: 60000 }]);
  });
  it("ne prend pas un achat pour une vente quand le NIF du fournisseur est illisible", () => {
    const f = lireFacture("QUINCAILLERIE EXEMPLE SARL   FACTURE N° 000457\nNIF,   00111\nnf   Doit : SOCIETE MODELE SARL\nNIF : 1000333444\nTotal HT 100 000\nTVA 18% 18 000\nTotal TTC 118 000", { nif: "1000333444", nom: "Société Modèle", pays: "TG" });
    expect(f.sens).toBe("ACHAT");
    expect(f.emetteur.nif).toBeNull();
    expect(f.client.nif).toBe("1000333444");
    const autreNom = lireFacture("QUINCAILLERIE EXEMPLE SARL\nnf   Doit : SOCIETE MODELE SARL\nNIF : 1000333444\nTotal TTC 118 000", { nif: "1000333444", nom: "Établissement Z", pays: "TG" });
    expect(autreNom.sens).toBe("ACHAT");
    expect(autreNom.alertes.some((x) => /Vérifiez le sens/.test(x.message))).toBe(true);
  });
  it("garde la vente quand notre NIF est en tête et le client sans NIF", () => {
    expect(lireFacture("SOCIETE MODELE SARL\nNIF : 1000333444\nClient : KOFFI EXEMPLE\nTotal TTC 118 000", { nif: "1000333444", nom: "Établissement Z", pays: "TG" }).sens).toBe("VENTE");
  });
  it("lit un ticket sans prix unitaire seulement si la somme retombe sur le hors taxe", () => {
    const t = (ht: string) => lire(`SUPERETTE EXEMPLE ETS\n2 x Riz parfume 5kg\n9 000\nTOTAL HT   ${ht}`).articles;
    expect(t("9 000")).toEqual([{ designation: "Riz parfume 5kg", quantity: 2, puHT: 4500, totalHT: 9000 }]);
    expect(t("12 000")).toEqual([]);
  });
  it("ne coupe pas 250 000 en 250 quand la quantité vaut 1", () => {
    expect(lire("EXEMPLE SARL\nTenue de comptabilité 2026   1   250 000   250 000\nTotal HT 250 000").articles).toEqual([{ designation: "Tenue de comptabilité 2026", quantity: 1, puHT: 250000, totalHT: 250000 }]);
  });
  it("ignore l'échéance et la commande pour la date", () => {
    expect(lire("EXEMPLE SARL\nÉchéance : 31/12/2026\nDate facture : 02/12/2026").date.valeur).toBe("2026-12-02");
  });
  it("montant écrit sous son étiquette", () => {
    expect(lire("EXEMPLE SARL\nNET À PAYER\n1 250 000 FCFA").montantTTC.valeur).toBe(1250000);
  });
  it("taux partiel : signale des articles exonérés", () => {
    const f = lire("EXEMPLE SARL\nTotal HT 100 000\nTVA 18% 9 000\nTotal TTC 109 000");
    expect(f.alertes.some((a) => a.message.includes("9 %"))).toBe(true);
  });
});

describe("Aucune valeur inventée", () => {
  it("ne propose rien sans texte lisible", () => {
    expect(analyserFacture({})).toBeNull();
    expect(analyserFacture({ text: "" })).toBeNull();
    expect(analyserFacture({ text: "....." })).toBeNull();
  });
  it("laisse vides et bloque les données absentes", () => {
    const r = analyserFacture({ text: "Bonjour, merci de votre visite le client 12" })!;
    expect(r.invoice).toMatchObject({ montantHT: 0, montantTVA: 0, montantTTC: 0, numeroPiece: "", date: "" });
    expect(r.alertes.filter((a) => a.niveau === "BLOQUANT").length).toBeGreaterThanOrEqual(3);
    expect(r.proposal.isBalanced).toBe(false);
  });
  it("ne déduit pas une TVA absente de la pièce", () => {
    const f = lireFacture("BOUTIQUE EXEMPLE\nFacture N° 12\nDate 02/12/2026\nNet à payer : 59 000 F", { aujourdhui: J });
    expect(f.montantTVA).toEqual({ valeur: 0, origine: "CALCULE" });
    expect(f.montantHT.valeur).toBe(59000);
    expect(f.alertes.some((a) => a.message.includes("Aucune TVA lue"))).toBe(true);
  });
  it("accepte la mention « ne facture pas la TVA »", () => {
    const f = lireFacture("ETS EXEMPLE\nFacture N° 12\nDate 02/12/2026\nTotal : 1\nNet à payer 25 000\nNE FACTURE PAS LA TVA", { aujourdhui: J });
    expect(f.sansTVA).toBe("NE_FACTURE_PAS");
    expect(f.montantTTC.valeur).toBe(25000);
    expect(f.mentions.find((m) => m.code === "TVA")?.etat).toBe("PRESENTE");
  });
  it("bloque des montants qui ne se recoupent pas", () => {
    const f = lireFacture(ACHAT.replace("177 000", "171 000"), { aujourdhui: J });
    expect(f.alertes.some((a) => a.niveau === "BLOQUANT" && a.message.includes("recoupent"))).toBe(true);
  });
  it("retrouve par le calcul un seul montant manquant", () => {
    const f = lireFacture(ACHAT.replace(/Total HT.*\n/, ""), { aujourdhui: J });
    expect(f.montantHT).toEqual({ valeur: 150000, origine: "CALCULE" });
  });
  it("ne prend pas un RIB pour un paiement par banque", () => {
    expect(lireFacture(ACHAT.replace("Règlement : espèces", ""), {}).modePaiement).toBe("CREDIT");
  });
});

describe("Imputation", () => {
  it.each([
    ["Objet : Honoraires de conseil juridique", "632400", "445400"],
    ["Objet : Réparation climatiseur", "624100", "445400"],
    ["Objet : Forfait internet fibre", "628100", "445400"],
    ["Objet : Achat papeterie", "605500", "445200"],
  ])("%s", (objet, charge, tva) => {
    const inv = parseInvoiceFromText(`EXEMPLE SARL\nNIF 1000111222\nFacture N° 7\nDate 02/12/2026\n${objet}\nTotal HT 100 000\nTVA 18% 18 000\nTotal TTC 118 000\nPayé par T-Money`, { aujourdhui: J });
    const p = generateSyscohadaProposal(inv);
    expect(p.lines.map((l) => l.accountCode)).toEqual([charge, tva, "552100"]);
    expect(p.isBalanced).toBe(true);
  });
});

it("reconstruit lignes et colonnes à partir de mots positionnés", () => {
  const mot = (texte: string, x0: number, y0: number) => ({ texte, x0, x1: x0 + texte.length * 6, y0, y1: y0 + 10 });
  expect(texteDepuisMots([mot("000", 224, 21), mot("Total", 0, 20), mot("HT", 34, 21), mot("150", 202, 20), mot("Facture", 0, 0)])).toBe("Facture\nTotal HT   150 000");
});
