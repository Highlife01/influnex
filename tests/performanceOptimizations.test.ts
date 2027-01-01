import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeAuth, fakeFirestore, resetFakeAdmin, seedDoc } from "./helpers/fakeAdmin";

vi.mock("@/lib/firebase/admin", () => ({
  FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
  getInfluNexAdminServices: () => ({
    auth: fakeAuth,
    firestore: fakeFirestore,
  }),
}));

import nextConfig from "../next.config";
import { INITIAL_CATEGORIES, INITIAL_CITIES } from "@/lib/data/catalog";
import {
  INITIAL_CATEGORY_OPTIONS,
  INITIAL_CITY_OPTIONS,
} from "@/lib/data/catalogOptions";
import {
  getLiveOpenCampaigns,
  invalidateLiveStoreCache,
} from "@/lib/data/liveStore";

describe("Performance & Caching Optimizations", () => {
  beforeEach(() => {
    resetFakeAdmin();
    invalidateLiveStoreCache();
  });

  it("keeps security headers global without clobbering specialized Cache-Control headers", async () => {
    expect(nextConfig.experimental?.optimizePackageImports).toContain(
      "lucide-react"
    );
    const rules = (await nextConfig.headers?.()) || [];
    const globalRule = rules.find((r) => r.source === "/(.*)");
    expect(globalRule).toBeDefined();
    expect(
      globalRule?.headers.some((h) => h.key.toLowerCase() === "cache-control")
    ).toBe(false);

    const creatorsRule = rules.find((r) => r.source === "/api/v1/creators");
    expect(
      creatorsRule?.headers.find((h) => h.key === "Cache-Control")?.value
    ).toContain("s-maxage=300");

    const campaignsPublicRule = rules.find(
      (r) => r.source === "/api/v1/campaigns"
    );
    expect(campaignsPublicRule?.missing).toEqual([
      { type: "query", key: "mine" },
    ]);
    expect(
      campaignsPublicRule?.headers.find((h) => h.key === "Cache-Control")?.value
    ).toContain("stale-while-revalidate=300");

    const ogRule = rules.find((r) => r.source === "/og/:path*");
    expect(
      ogRule?.headers.find((h) => h.key === "Cache-Control")?.value
    ).toContain("s-maxage=86400");

    const homeRule = rules.find((r) => r.source === "/:locale(tr|en)");
    expect(
      homeRule?.headers.find((h) => h.key === "Cache-Control")?.value
    ).toContain("s-maxage=300");

    const editorialRule = rules.find(
      (r) => typeof r.source === "string" && r.source.includes("hakkimizda")
    );
    expect(
      editorialRule?.headers.find((h) => h.key === "Cache-Control")?.value
    ).toContain("s-maxage=1800");

    const cloudbuildYaml = fs.readFileSync(
      path.resolve(process.cwd(), "cloudbuild.yaml"),
      "utf8"
    );
    expect(cloudbuildYaml).toContain("--cpu-boost");

    const privateDashboardRule = rules.find(
      (r) =>
        r.source === "/:locale(tr|en)/:section(admin|yonetim|panel|giris|kayit)"
    );
    expect(
      privateDashboardRule?.headers.find((h) => h.key === "Cache-Control")?.value
    ).toContain("no-store");
  });

  it("prevents eager runtime imports of firebase/auth on public shells", () => {
    for (const relPath of [
      "src/components/auth/NavbarAuthActions.tsx",
      "src/components/OfferRequestCard.tsx",
    ]) {
      const content = fs.readFileSync(
        path.resolve(process.cwd(), relPath),
        "utf8"
      );
      const source = ts.createSourceFile(
        relPath,
        content,
        ts.ScriptTarget.Latest,
        true
      );
      for (const stmt of source.statements) {
        if (!ts.isImportDeclaration(stmt)) continue;
        const spec = (stmt.moduleSpecifier as ts.StringLiteral).text;
        if (spec === "@/lib/firebase/authClient" || spec === "@/lib/firebase/client") {
          expect(stmt.importClause?.isTypeOnly).toBe(true);
        }
        if (spec === "firebase/auth") {
          expect(stmt.importClause?.isTypeOnly).toBe(true);
        }
      }
    }

    const introContent = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/BrandIntroOverlay.tsx"),
      "utf8"
    );
    expect(introContent).toContain("next/dynamic");
    expect(introContent).toContain("./BrandIntroDialog");
  });

  it("memoizes getLiveOpenCampaigns and invalidates cleanly on campaign cache clear", async () => {
    seedDoc("influnex_campaigns", "cmp_1", {
      id: "cmp_1",
      tenantId: "influnex",
      title: "İlk Kampanya",
      brandName: "Marka A",
      budgetMinorUnits: 500_000,
      status: "OPEN",
      createdAt: "2026-12-20T00:00:00.000Z",
    });

    const first = await getLiveOpenCampaigns();
    expect(first).toHaveLength(1);

    // Seed second campaign without invalidating cache -> cached list still has 1
    seedDoc("influnex_campaigns", "cmp_2", {
      id: "cmp_2",
      tenantId: "influnex",
      title: "İkinci Kampanya",
      brandName: "Marka B",
      budgetMinorUnits: 800_000,
      status: "OPEN",
      createdAt: "2026-12-21T00:00:00.000Z",
    });
    const stillCached = await getLiveOpenCampaigns();
    expect(stillCached).toHaveLength(1);

    invalidateLiveStoreCache("influnex_campaigns");
    const refreshed = await getLiveOpenCampaigns();
    expect(refreshed).toHaveLength(2);
    expect(refreshed[0]?.id).toBe("cmp_2");
  });

  it("keeps catalogOptions in parity with catalog and defers Firestore/Zod on auth UI", () => {
    expect(INITIAL_CATEGORIES).toHaveLength(INITIAL_CATEGORY_OPTIONS.length);
    expect(INITIAL_CITIES).toHaveLength(INITIAL_CITY_OPTIONS.length);
    for (let i = 0; i < INITIAL_CATEGORIES.length; i += 1) {
      expect(INITIAL_CATEGORIES[i]!.id).toBe(INITIAL_CATEGORY_OPTIONS[i]!.id);
      expect(INITIAL_CATEGORIES[i]!.slugTr).toBe(
        INITIAL_CATEGORY_OPTIONS[i]!.slugTr
      );
      expect(INITIAL_CATEGORIES[i]!.seoDescriptionTr.length).toBeGreaterThan(10);
    }
    for (let i = 0; i < INITIAL_CITIES.length; i += 1) {
      expect(INITIAL_CITIES[i]!.slug).toBe(INITIAL_CITY_OPTIONS[i]!.slug);
      expect(INITIAL_CITIES[i]!.plateCode).toBe(
        INITIAL_CITY_OPTIONS[i]!.plateCode
      );
    }

    const authContent = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/auth/GoogleRoleAuth.tsx"),
      "utf8"
    );
    const source = ts.createSourceFile(
      "src/components/auth/GoogleRoleAuth.tsx",
      authContent,
      ts.ScriptTarget.Latest,
      true
    );
    const forbiddenStaticRuntimeSpecs = new Set([
      "firebase/firestore",
      "@/lib/firebase/client",
      "@/lib/data/catalog",
      "@/lib/validators/schemas",
    ]);
    for (const stmt of source.statements) {
      if (!ts.isImportDeclaration(stmt)) continue;
      const spec = (stmt.moduleSpecifier as ts.StringLiteral).text;
      if (forbiddenStaticRuntimeSpecs.has(spec)) {
        expect(stmt.importClause?.isTypeOnly).toBe(true);
      }
    }
  });
});
