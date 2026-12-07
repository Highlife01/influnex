import { beforeEach, describe, expect, it, vi } from "vitest";

const { lookupMock } = vi.hoisted(() => ({ lookupMock: vi.fn() }));
vi.mock("node:dns/promises", () => ({ lookup: lookupMock }));

vi.mock("@/lib/firebase/admin", () => ({
  FirebaseAdminConfigurationError: class extends Error {},
  getInfluNexAdminServices: () => ({
    auth: {},
    firestore: {
      collection: () => ({
        get: async () => ({ docs: [] }),
      }),
    },
  }),
}));

import {
  analyzeBrandHtml,
  BrandScanError,
  buildSuggestions,
  decodeBody,
  isPrivateOrReservedIp,
  isRootDisallowedByRobots,
  normalizeScanUrlInput,
  scanBrandWebsite,
  summarizeMarketplace,
} from "@/lib/brandScan/scanner";
import { POST as brandScanPost } from "@/app/api/v1/brand-scan/route";
import { resetBrandScanRateLimit } from "@/lib/brandScan/rateLimit";

const SAMPLE_HTML = `<!doctype html><html lang="tr"><head>
<title>Bade Natural | Doğal Cilt Bakımı</title>
<meta name="description" content="Doğal içerikli cilt bakım serumu ve kozmetik ürünleri. Ücretsiz kargo.">
<meta property="og:site_name" content="Bade Natural">
<script type="application/ld+json">{"@type":"Product","name":"Serum"}</script>
</head><body>
<h1>Doğal Cilt Bakımı</h1><h2>Yeni serum koleksiyonu</h2>
<a href="https://www.instagram.com/badenatural/">IG</a>
<a href="https://www.instagram.com/p/ABC123/">post</a>
<a href="https://www.tiktok.com/@badenatural">TT</a>
<button>Sepete Ekle</button>
<p>İletişim: info@badenatural.com 0532 000 00 00</p>
</body></html>`;

function mockFetchSequence(responses: Array<() => Response>) {
  const fn = vi.fn();
  for (const r of responses) fn.mockImplementationOnce(async () => r());
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("Brand Scan: SSRF safety, robots.txt, HTML analysis and API", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    lookupMock.mockReset();
    resetBrandScanRateLimit();
  });

  it("classifies private, loopback, link-local, CGNAT and mapped IPv6 addresses as unsafe", () => {
    for (const ip of [
      "127.0.0.1", "10.1.2.3", "172.16.5.4", "192.168.1.1", "169.254.169.254",
      "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1",
    ]) {
      expect(isPrivateOrReservedIp(ip), ip).toBe(true);
    }
    expect(isPrivateOrReservedIp("93.184.216.34")).toBe(false);
    expect(isPrivateOrReservedIp("2606:2800:220:1::1")).toBe(false);
  });

  it("parses robots.txt and only blocks when the root is disallowed for * or InfluNexBot", () => {
    expect(isRootDisallowedByRobots("User-agent: *\nDisallow: /")).toBe(true);
    expect(isRootDisallowedByRobots("User-agent: *\nDisallow: /admin")).toBe(false);
    expect(isRootDisallowedByRobots("User-agent: Googlebot\nDisallow: /")).toBe(false);
    expect(isRootDisallowedByRobots("User-agent: InfluNexBot\nDisallow: /")).toBe(true);
    expect(isRootDisallowedByRobots("# comment\nUser-agent: *\nAllow: /")).toBe(false);
  });

  it("extracts site facts, social handles (ignoring post links) and never returns emails or phones", () => {
    const f = analyzeBrandHtml(SAMPLE_HTML, "https://www.badenatural.com/");
    expect(f.siteName).toBe("Bade Natural");
    expect(f.language).toBe("tr");
    expect(f.social.instagram).toBe("@badenatural");
    expect(f.social.tiktok).toBe("@badenatural");
    expect(f.hasProductMarkup).toBe(true);
    expect(f.looksLikeEcommerce).toBe(true);
    expect(f.headings).toContain("Doğal Cilt Bakımı");
    const serialized = JSON.stringify(f);
    expect(serialized).not.toContain("info@badenatural.com");
    expect(serialized).not.toContain("0532");
  });

  it("builds clearly labelled rule-based suggestions with a detected category", () => {
    const f = analyzeBrandHtml(SAMPLE_HTML, "https://www.badenatural.com/");
    const s = buildSuggestions(f);
    expect(s.detectedCategorySlug).toBeTruthy();
    expect(s.campaignIdeas.length).toBeGreaterThanOrEqual(3);
    expect(s.contentGaps.length).toBeGreaterThanOrEqual(1);
  });

  it("does not misclassify words that merely contain a short keyword (robotu != oto) and prefers the best-matching category", () => {
    const html = `<html lang="tr"><head><title>Yemek Takımı, Kahve Makinesi, Mutfak, Sofra ve Küçük Ev Aletleri - Karaca</title>
<meta name="description" content="Yemek takımları, kahve makinesi, mutfak robotu, tencere seti ve küçük ev aletleri"></head><body><h1>Mutfak ve Sofra Ürünleri</h1></body></html>`;
    const s = buildSuggestions(analyzeBrandHtml(html, "https://www.karaca.com/"));
    expect(s.detectedCategorySlug).toBe("ev-ve-dekorasyon");
    expect(s.detectedCategorySlug).not.toBe("otomotiv");
  });

  it("decodes Turkish legacy charsets (windows-1254) from Content-Type or meta tags", () => {
    const latin5 = Buffer.from([0x4b, 0xfc, 0xe7, 0xfc, 0x6b, 0x20, 0x45, 0x76]); // "Küçük Ev" in windows-1254
    expect(decodeBody(latin5, "text/html; charset=windows-1254")).toBe("Küçük Ev");
    const withMeta = Buffer.concat([Buffer.from('<meta charset="windows-1254">'), latin5]);
    expect(decodeBody(withMeta, "text/html")).toContain("Küçük Ev");
    expect(decodeBody(Buffer.from("Küçük", "utf-8"), "text/html; charset=utf-8")).toBe("Küçük");
  });

  it("returns an honest empty marketplace state and real price ranges only from provided profiles", () => {
    expect(summarizeMarketplace([], 0).priceRangeMinorUnits).toBeNull();
    const mk = (price: number) => ({
      username: `u${price}`, displayName: "x", cityNameTr: "İstanbul", platforms: ["INSTAGRAM"],
      totalFollowers: 1000, averageEngagementRate: 3, startingPriceMinorUnits: price,
      metricVerificationSource: "USER_DECLARED", profilePath: "/tr/influencer/x",
    });
    const r = summarizeMarketplace([mk(100_000), mk(300_000), mk(200_000)], 3);
    expect(r.priceRangeMinorUnits).toEqual({ min: 100_000, median: 200_000, max: 300_000 });

    const partlyPriced = summarizeMarketplace([mk(0), mk(250_000), mk(0)], 3);
    expect(partlyPriced.priceRangeMinorUnits).toEqual({ min: 250_000, median: 250_000, max: 250_000 });
    const unpriced = summarizeMarketplace([mk(0), mk(0)], 2);
    expect(unpriced.priceRangeMinorUnits).toBeNull();
    expect(unpriced.matchedCreatorCount).toBe(2);
  });

  it("normalizes URL input to https and rejects blocked targets before any network call", async () => {
    expect(normalizeScanUrlInput("badenatural.com")).toBe("https://badenatural.com");
    expect(normalizeScanUrlInput("http://badenatural.com")).toBe("https://badenatural.com");

    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    for (const bad of ["localhost", "169.254.169.254", "https://user:pw@badenatural.com", "x"]) {
      await expect(scanBrandWebsite(bad)).rejects.toBeInstanceOf(BrandScanError);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("blocks hosts that resolve to private IPs (DNS rebinding / internal hostnames)", async () => {
    lookupMock.mockResolvedValue([{ address: "10.0.0.5", family: 4 }]);
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await expect(scanBrandWebsite("internal-looking.example.com")).rejects.toMatchObject({
      code: "URL_BLOCKED",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("refuses to follow a redirect that points to a private address", async () => {
    lookupMock.mockImplementation(async (host: string) =>
      host === "evil.example.com"
        ? [{ address: "10.0.0.9", family: 4 }]
        : [{ address: "93.184.216.34", family: 4 }]
    );
    mockFetchSequence([
      () => new Response("User-agent: *\nAllow: /", { status: 200, headers: { "content-type": "text/plain" } }),
      () => new Response(null, { status: 302, headers: { location: "https://evil.example.com/" } }),
    ]);
    await expect(scanBrandWebsite("badenatural.com")).rejects.toMatchObject({ code: "URL_BLOCKED" });
  });

  it("respects robots.txt and stops without fetching the homepage", async () => {
    lookupMock.mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
    const fetchFn = mockFetchSequence([
      () => new Response("User-agent: *\nDisallow: /", { status: 200, headers: { "content-type": "text/plain" } }),
    ]);
    await expect(scanBrandWebsite("badenatural.com")).rejects.toMatchObject({ code: "ROBOTS_DISALLOWED" });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("produces a full report for an allowed public site", async () => {
    lookupMock.mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
    mockFetchSequence([
      () => new Response("User-agent: *\nAllow: /", { status: 200, headers: { "content-type": "text/plain" } }),
      () => new Response(SAMPLE_HTML, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }),
    ]);
    const report = await scanBrandWebsite("badenatural.com", { budgetMinorUnits: 1_500_000 });
    expect(report.found.siteName).toBe("Bade Natural");
    expect(report.briefDraft?.requiresAdvertiserApproval).toBe(true);
    expect(report.disclaimer).toContain("e-posta ve telefon");
    expect(JSON.stringify(report)).not.toContain("info@badenatural.com");
  });

  it("API: validates input, rate-limits per IP and maps errors to HTTP codes", async () => {
    const mkReq = (body: unknown, ip = "1.2.3.4") =>
      new Request("https://www.influnex.com.tr/api/v1/brand-scan", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://www.influnex.com.tr",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify(body),
      });

    const bad = await brandScanPost(mkReq({ url: "x" }));
    expect(bad.status).toBe(400);

    const blocked = await brandScanPost(mkReq({ url: "localhost" }));
    expect(blocked.status).toBe(422);

    const foreign = await brandScanPost(
      new Request("https://www.influnex.com.tr/api/v1/brand-scan", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://evil.example" },
        body: JSON.stringify({ url: "badenatural.com" }),
      })
    );
    expect(foreign.status).toBe(403);

    resetBrandScanRateLimit();
    let last = 200;
    for (let i = 0; i < 8; i += 1) {
      last = (await brandScanPost(mkReq({ url: "localhost" }, "9.9.9.9"))).status;
    }
    expect(last).toBe(429);
  });
});
