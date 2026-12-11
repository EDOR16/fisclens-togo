import { describe, it, expect } from "vitest";
import {
  PaiementError,
  ajouterMois,
  forfaitsPayables,
  formaterNumero,
  montantAbonnement,
  normaliserNumeroTogo,
  normaliserReference,
  nouvelleFinAbonnement,
  validerDemande,
} from "@/lib/paiement-tmoney";

describe("paiement T-Money : montant", () => {
  it("multiplie le prix du catalogue par le nombre de mois", () => {
    expect(montantAbonnement("STARTER", 1)).toBe(45_000);
    expect(montantAbonnement("PRO", 3)).toBe(225_000);
  });

  it("refuse le forfait sur devis, un forfait inconnu et une durée non proposée", () => {
    expect(() => montantAbonnement("PREMIUM", 1)).toThrow(PaiementError);
    expect(() => montantAbonnement("GOLD", 1)).toThrow(PaiementError);
    expect(() => montantAbonnement("PRO", 2)).toThrow(PaiementError);
    expect(forfaitsPayables()).toEqual(["STARTER", "PRO"]);
  });
});

describe("paiement T-Money : saisie", () => {
  it("met le numéro au format +228", () => {
    expect(normaliserNumeroTogo("90 00 00 00")).toBe("+22890000000");
    expect(normaliserNumeroTogo("+228 90-00-00-00")).toBe("+22890000000");
    expect(normaliserNumeroTogo("0022890000000")).toBe("+22890000000");
    expect(normaliserNumeroTogo("9000000")).toBeNull();
    expect(normaliserNumeroTogo("+229 90000000")).toBeNull();
    expect(normaliserNumeroTogo(undefined)).toBeNull();
    expect(formaterNumero("+22890000000")).toBe("+228 90 00 00 00");
  });

  it("nettoie la référence du SMS et refuse ce qui n'en est pas une", () => {
    expect(normaliserReference(" tm 2612.1234 ")).toBe("TM2612.1234");
    expect(normaliserReference("ab")).toBeNull();
    expect(normaliserReference("<script>")).toBeNull();
  });

  it("valide une demande complète et calcule le montant côté serveur", () => {
    const d = validerDemande({ plan: "PRO", mois: 12, numeroPayeur: "91 23 45 67", reference: "abc123" });
    expect(d).toEqual({ plan: "PRO", mois: 12, montant: 900_000, numeroPayeur: "+22891234567", reference: "ABC123" });
    expect(() => validerDemande({ plan: "PRO", mois: 1, numeroPayeur: "12", reference: "abc123" })).toThrow(PaiementError);
  });
});

describe("paiement T-Money : période payée", () => {
  const ici = new Date("2026-12-11T10:00:00Z");

  it("part d'aujourd'hui si l'abonnement est terminé ou absent", () => {
    expect(nouvelleFinAbonnement(null, ici, 1).toISOString()).toBe("2027-01-11T10:00:00.000Z");
    expect(nouvelleFinAbonnement(new Date("2026-01-01T00:00:00Z"), ici, 3).toISOString()).toBe("2027-03-11T10:00:00.000Z");
  });

  it("prolonge à partir de la fin actuelle si elle est encore à venir", () => {
    expect(nouvelleFinAbonnement(new Date("2027-02-01T00:00:00Z"), ici, 1).toISOString()).toBe("2027-03-01T00:00:00.000Z");
  });

  it("garde le dernier jour du mois quand le jour n'existe pas", () => {
    expect(ajouterMois(new Date("2027-01-31T00:00:00Z"), 1).toISOString()).toBe("2027-02-28T00:00:00.000Z");
  });
});
