import { describe, it, expect, vi, afterEach } from "vitest";
import { authFetch } from "@/lib/api-client";

describe("authFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("envoie le jeton et le dossier actif sélectionné", async () => {
    const store: Record<string, string> = { fl_token: "tok", fl_tenant_id: "dossier-B" };
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", { getItem: (k: string) => store[k] ?? null });
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);

    await authFetch("/api/v1/fiscal/tva?periode=2026-11", { method: "GET" });

    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get("x-tenant-id")).toBe("dossier-B");
    expect(headers.get("Authorization")).toBe("Bearer tok");
  });

  it("ne remplace pas un en-tête fourni par l'appelant", async () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", { getItem: () => "x" });
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);

    await authFetch("/api/v1/x", { headers: { "x-tenant-id": "explicite" } });
    expect((fetchMock.mock.calls[0][1].headers as Headers).get("x-tenant-id")).toBe("explicite");
  });
});
