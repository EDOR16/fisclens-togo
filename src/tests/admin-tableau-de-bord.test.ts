import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/server/jwt", () => ({ verifyJwt: async () => ({ userId: "u1" }) }));
// Seuls des comptages existent ici : toute lecture d'un dossier ou d'une écriture ferait échouer la route.
vi.mock("@/lib/server/prisma", () => ({
  prisma: {
    user: { findUnique: async () => ({ id: "u1", email: "a@b.tg", name: "A", isSuperAdmin: true }), count: async () => 5 },
    tenant: { count: async () => 3 },
  },
}));

import { GET } from "@/app/api/v1/admin/dashboard-stats/route";

describe("tableau de bord de l'administrateur", () => {
  it("ne renvoie que des compteurs, aucune donnée d'un client", async () => {
    const r = await GET(
      new NextRequest("http://localhost/api/v1/admin/dashboard-stats", { headers: { authorization: "Bearer x" } }),
      { params: {} } as any
    );
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ platformStats: { totalTenants: 3, totalUsers: 5 } });
  });
});
