import { describe, it, expect } from "vitest";
import {
  erreurNouveauMotDePasse,
  jetonEncoreValide,
  lienReinitialisation,
  urlApplication,
} from "@/lib/auth/reinitialisation";

describe("Réinitialisation du mot de passe", () => {
  it("exige 10 caractères (comme l'inscription) et une confirmation identique", () => {
    expect(erreurNouveauMotDePasse("court", "court")).toMatch(/au moins 10/);
    expect(erreurNouveauMotDePasse("assez-long-1", "assez-long-2")).toMatch(/ne correspondent pas/);
    expect(erreurNouveauMotDePasse("assez-long-1", "assez-long-1")).toBeNull();
  });

  it("un jeton absent ou expiré n'est jamais accepté", () => {
    const maintenant = new Date("2026-12-08T12:00:00Z");
    const dans5min = new Date("2026-12-08T12:05:00Z");
    const ilYa1min = new Date("2026-12-08T11:59:00Z");
    expect(jetonEncoreValide("empreinte", dans5min, maintenant)).toBe(true);
    expect(jetonEncoreValide("empreinte", ilYa1min, maintenant)).toBe(false);
    expect(jetonEncoreValide(null, dans5min, maintenant)).toBe(false);
    expect(jetonEncoreValide("empreinte", null, maintenant)).toBe(false);
  });

  it("le lien pointe vers l'application elle-même, jamais vers localhost par défaut", () => {
    expect(urlApplication(undefined, "https://fisclens-togo.vercel.app")).toBe("https://fisclens-togo.vercel.app");
    expect(urlApplication("  ", "https://fisclens-togo.vercel.app")).toBe("https://fisclens-togo.vercel.app");
    expect(urlApplication("https://app.fisclens.tg/", "https://x.vercel.app")).toBe("https://app.fisclens.tg");
    expect(lienReinitialisation("https://app.fisclens.tg", "abc123", "u1")).toBe(
      "https://app.fisclens.tg/reset-password?token=abc123&uid=u1",
    );
  });
});
