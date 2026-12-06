import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/v1/fiscal/declarations/route";

const URL_BASE = "http://localhost/api/v1/fiscal/declarations";
const ctx = { params: {} };

describe("🔒 /api/v1/fiscal/declarations — contrôle d'accès", () => {
  it("refuse la lecture sans authentification (401), même avec un tenantId", async () => {
    const res = await GET(
      new NextRequest(`${URL_BASE}?tenantId=tenant-demo-stcs`),
      ctx,
    );
    expect(res.status).toBe(401);
  });

  it("refuse la création sans authentification (401), même avec un tenantId dans le corps", async () => {
    const req = new NextRequest(URL_BASE, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-tenant-id": "tenant-demo-stcs",
      },
      body: JSON.stringify({
        tenantId: "tenant-demo-stcs",
        key: "CUSTOM-1",
        label: "Taxe pirate",
        dueDate: "2026-12-31",
      }),
    });
    const res = await POST(req, ctx);
    expect(res.status).toBe(401);
  });

  it("refuse un token invalide (401)", async () => {
    const req = new NextRequest(`${URL_BASE}?tenantId=tenant-demo-stcs`, {
      headers: { Authorization: "Bearer faux.jeton.jwt" },
    });
    const res = await GET(req, ctx);
    expect(res.status).toBe(401);
  });
});
