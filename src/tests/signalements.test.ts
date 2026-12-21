import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { create, count } = vi.hoisted(() => ({ create: vi.fn(), count: vi.fn() }));
vi.mock("@/lib/server/prisma", () => ({ prisma: { signalementTexte: { create, count } } }));

import { POST } from "@/app/api/v1/bibliotheque/signalements/route";
import { GET } from "@/app/api/v1/admin/signalements/route";
import { PATCH } from "@/app/api/v1/admin/signalements/[id]/route";
import { motTouche } from "@/lib/bibliotheque/signalements";
import { articlesDuCode } from "@/lib/bibliotheque/textes-articles";
import { __resetRateLimits } from "@/lib/server/rate-limit";

const URL_API = "http://localhost/api/v1/bibliotheque/signalements";
const envoyer = (corps: unknown) => POST(new NextRequest(URL_API, { method: "POST", body: JSON.stringify(corps), headers: { "x-forwarded-for": "10.0.0.1" } }));
const valide = { code: "bj-cgi", index: 228, passage: "« 8 » : au taux de 8 %", message: "Il faut lire 18 %." };

describe("signalement d'une faute", () => {
  beforeEach(() => {
    __resetRateLimits();
    create.mockReset().mockResolvedValue({});
    count.mockReset().mockResolvedValue(0);
  });

  it("enregistre le signalement avec le numéro d'article lu par le serveur, sans donnée personnelle", async () => {
    expect((await envoyer({ ...valide, numero: "faux", email: "x@y.z" })).status).toBe(201);
    const numero = (await articlesDuCode("bj-cgi"))[228].numero;
    expect(create).toHaveBeenCalledWith({ data: { code: "bj-cgi", articleIndex: 228, numero, passage: valide.passage, message: valide.message } });
  });

  it("refuse un message vide, un texte inconnu ou un article qui n'existe pas", async () => {
    expect((await envoyer({ ...valide, message: "  " })).status).toBe(422);
    expect((await envoyer({ ...valide, message: "x".repeat(1001) })).status).toBe(422);
    expect((await envoyer({ ...valide, code: "../secret" })).status).toBe(404);
    expect((await envoyer({ ...valide, index: 999999 })).status).toBe(404);
    expect(create).not.toHaveBeenCalled();
  });

  it("n'enregistre rien pour un robot, et limite le nombre d'envois", async () => {
    expect((await envoyer({ ...valide, site: "http://spam" })).status).toBe(201);
    expect(create).not.toHaveBeenCalled();
    for (let i = 0; i < 9; i++) await envoyer(valide);
    expect((await envoyer(valide)).status).toBe(429);
    __resetRateLimits();
    count.mockResolvedValue(200);
    expect((await envoyer(valide)).status).toBe(429);
  });

  it("dit que l'envoi a échoué quand la base ne répond pas", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    create.mockRejectedValue(new Error("base"));
    expect((await envoyer(valide)).status).toBe(500);
  });

  it("réserve la relecture à l'administrateur", async () => {
    const req = new NextRequest("http://localhost/api/v1/admin/signalements");
    expect((await GET(req, { params: {} })).status).toBe(401);
    expect((await PATCH(req, { params: { id: "a" } })).status).toBe(401);
  });
});

describe("mot touché", () => {
  const texte = "Le taux est fixé à 18 % pour l'exercice. Suite";
  it("rend le mot sous le doigt et son contexte", () => {
    expect(motTouche(texte, 4)).toEqual({ mot: "taux", passage: texte });
    expect(motTouche(texte, 7)?.mot).toBe("taux");
    expect(motTouche(texte, texte.indexOf("exercice") + 2)?.mot).toBe("l'exercice");
  });
  it("coupe un long contexte entre deux mots, et ne rend rien dans le vide", () => {
    const long = `${"avant ".repeat(40)}cible${" après".repeat(40)}`;
    const m = motTouche(long, 242)!;
    expect(m.mot).toBe("cible");
    expect(m.passage).toMatch(/^… avant .* cible .* après …$/);
    expect(m.passage.length).toBeLessThan(170);
    expect(motTouche("a   b", 3)).toBeNull();
    expect(motTouche("", 0)).toBeNull();
  });
});
