import { describe, expect, it } from "vitest";
import { lienWhatsApp, NUMERO_WHATSAPP_AFFICHE } from "@/lib/contact";

describe("contact WhatsApp", () => {
  it("construit un lien wa.me sans signe + et avec le message encodé", () => {
    expect(lienWhatsApp("Bonjour, l'offre & le prix ?")).toBe("https://wa.me/22893944001?text=Bonjour%2C%20l'offre%20%26%20le%20prix%20%3F");
    expect(NUMERO_WHATSAPP_AFFICHE).toBe("+228 93 94 40 01");
  });
});
