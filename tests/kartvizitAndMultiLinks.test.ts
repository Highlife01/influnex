import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyIdTokenMock,
  getUserMock,
  whereGetMock,
  docGetMock,
  docSetMock,
  collectionGetMock,
} = vi.hoisted(() => ({
  verifyIdTokenMock: vi.fn(),
  getUserMock: vi.fn(),
  whereGetMock: vi.fn(),
  docGetMock: vi.fn(),
  docSetMock: vi.fn(),
  collectionGetMock: vi.fn(),
}));

vi.mock("@/lib/firebase/admin", () => ({
  FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
  getInfluNexAdminServices: () => ({
    auth: {
      verifyIdToken: verifyIdTokenMock,
      getUser: getUserMock,
    },
    firestore: {
      collection: (name: string) => ({
        get: () => collectionGetMock(name),
        where: (field: string, op: string, val: unknown) => ({
          get: () => whereGetMock(name, field, op, val),
        }),
        doc: (docId: string) => ({
          get: () => docGetMock(name, docId),
          set: (data: unknown, opts?: unknown) =>
            docSetMock(name, docId, data, opts),
        }),
      }),
    },
  }),
}));

import { GET as getCreatorQr } from "@/app/api/qr/[username]/route";
import { POST as upsertOwnProfile } from "@/app/api/v1/creators/me/route";
import { GET as getCreatorVCard } from "@/app/api/vcard/[username]/route";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import {
  resolveDigitalCardTheme,
  resolveDigitalCardThemeKey,
} from "@/lib/kart/cardThemes";
import { buildCreatorVCard } from "@/lib/kart/vcard";
import { renderQrSvg } from "@/lib/qr/qrSvg";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";
import {
  MAX_CUSTOM_LINKS,
  normalizeCustomLinks,
} from "@/lib/social/creatorSocialLinks";
import type { PublicCreatorProfile } from "@/lib/types/domain";

function buildSampleCreator(
  overrides: Partial<PublicCreatorProfile> = {}
): PublicCreatorProfile {
  return {
    id: "uid_creator_kart",
    tenantId: "influnex",
    username: "aysekozmetik",
    previousUsernames: ["eski-ayse"],
    displayName: "Ayşe Yılmaz",
    headlineTr: "İstanbul Güzellik & UGC İçerik Üreticisi",
    headlineEn: "Istanbul Beauty & UGC Creator",
    bioTr: "Cilt bakımı ve gerçek kullanıcı incelemeleri üretiyorum.",
    bioEn: "Skincare and UGC product reviews.",
    avatarUrl: "",
    coverUrl: "",
    countryCode: "TR",
    citySlug: "istanbul",
    cityNameTr: "İstanbul",
    spokenLanguages: ["tr"],
    categorySlugs: ["guzellik-kozmetik"],
    platforms: ["INSTAGRAM", "TIKTOK", "YOUTUBE"],
    primaryPlatform: "INSTAGRAM",
    socialProfileUrl: "https://www.instagram.com/aysekozmetik",
    socialLinks: {
      INSTAGRAM: "https://www.instagram.com/aysekozmetik",
      TIKTOK: "https://www.tiktok.com/@aysekozmetik",
      YOUTUBE: "https://www.youtube.com/@aysekozmetik",
      X: "https://x.com/aysekozmetik",
      LINKEDIN: "https://www.linkedin.com/in/aysekozmetik",
      WEBSITE: "https://ayseyilmaz.com",
    },
    customLinks: [
      {
        id: "lnk_trendyol",
        label: "Trendyol Favorilerim",
        url: "https://www.trendyol.com/koleksiyonlar/ayse",
      },
    ],
    cardTheme: "emerald",
    totalFollowers: 85000,
    averageEngagementRate: 0,
    averageViews: 140000,
    metricVerificationSource: "USER_DECLARED",
    audienceSummaryTr: "",
    audienceSummaryEn: "",
    startingPriceMinorUnits: 350000,
    currency: "TRY",
    averageDeliveryDays: 3,
    completedOrdersCount: 4,
    verifiedReviewCount: 0,
    averageRating: null,
    offersUgc: true,
    verificationBadges: {
      emailVerified: true,
      phoneVerified: false,
      identityVerified: false,
      socialVerified: false,
    },
    status: "APPROVED",
    qualityScore: 88,
    portfolio: [],
    updatedAt: "2027-01-02T00:00:00.000Z",
    ...overrides,
  };
}

describe("Kartvizit App, QR/vCard Endpoints & Multi-Link Persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
  });

  it("generates crisp QR SVG markup and supports card themes safely", () => {
    const svg = renderQrSvg("https://www.influnex.com.tr/kart/aysekozmetik", {
      size: 320,
    });
    expect(svg.startsWith("<?xml")).toBe(true);
    expect(svg).toContain("<svg");
    expect(svg).toContain('width="320"');
    expect(svg).not.toContain("<script");

    expect(resolveDigitalCardThemeKey("emerald")).toBe("emerald");
    expect(resolveDigitalCardThemeKey("unknown-theme")).toBeUndefined();
    expect(resolveDigitalCardTheme("unknown-theme").key).toBe("slate");
  });

  it("normalizes custom links, strips unsafe schemes, deduplicates URLs, and caps at 8", () => {
    const links = normalizeCustomLinks([
      { id: "1", label: "Kötü Link", url: "javascript:alert(1)" },
      { label: "Trendyol", url: "https://www.trendyol.com/ayse" },
      { label: "Trendyol Tekrar", url: "https://www.trendyol.com/ayse" },
      ...Array.from({ length: 10 }, (_, idx) => ({
        label: `Link ${idx + 1}`,
        url: `https://example.com/p/${idx + 1}`,
      })),
    ]);
    expect(links.length).toBe(MAX_CUSTOM_LINKS);
    expect(links.some((item) => item.url.startsWith("javascript:"))).toBe(false);
    expect(links[0]?.label).toBe("Trendyol");
  });

  it("builds RFC 6350 vCard from public creator fields without leaking private phone", () => {
    const creator = buildSampleCreator();
    const vcard = buildCreatorVCard(creator);
    expect(vcard).toContain("BEGIN:VCARD");
    expect(vcard).toContain("FN:Ayşe Yılmaz");
    expect(vcard).toContain("NICKNAME:@aysekozmetik");
    expect(vcard).toContain("URL;TYPE=PREF:https://www.influnex.com.tr/kart/aysekozmetik");
    expect(vcard).toContain("URL:https://www.youtube.com/@aysekozmetik");
    expect(vcard).toContain("URL:https://ayseyilmaz.com");
    expect(vcard).not.toContain("TEL;");
    expect(vcard).toContain("END:VCARD");
  });

  it("serves QR SVG and .vcf downloads for canonical and redirected usernames", async () => {
    const creator = buildSampleCreator();
    collectionGetMock.mockImplementation((name: string) => {
      if (name === "influnex_publicCreatorProfiles") {
        return Promise.resolve({
          docs: [{ id: creator.id, data: () => creator }],
        });
      }
      return Promise.resolve({ docs: [] });
    });

    const qrRes = await getCreatorQr(
      new Request("https://www.influnex.com.tr/api/qr/eski-ayse?size=400&download=1"),
      { params: Promise.resolve({ username: "eski-ayse" }) }
    );
    expect(qrRes.status).toBe(200);
    expect(qrRes.headers.get("content-type")).toContain("image/svg+xml");
    expect(qrRes.headers.get("content-disposition")).toContain(
      "influnex-aysekozmetik-qr.svg"
    );
    expect(qrRes.headers.get("content-security-policy")).toContain("default-src 'none'");

    const vcardRes = await getCreatorVCard(
      new Request("https://www.influnex.com.tr/api/vcard/eski-ayse"),
      { params: Promise.resolve({ username: "eski-ayse" }) }
    );
    expect(vcardRes.status).toBe(200);
    expect(vcardRes.headers.get("content-type")).toContain("text/vcard");
    expect(vcardRes.headers.get("content-disposition")).toContain(
      "influnex-aysekozmetik.vcf"
    );
    const vcardBody = await vcardRes.text();
    expect(vcardBody).toContain("URL;TYPE=PREF:https://www.influnex.com.tr/kart/aysekozmetik");

    const notFoundQr = await getCreatorQr(
      new Request("https://www.influnex.com.tr/api/qr/yokboylebiri"),
      { params: Promise.resolve({ username: "yokboylebiri" }) }
    );
    expect(notFoundQr.status).toBe(404);
  });

  it("saves 6 social channels, custom bio links, and digital card theme via /api/v1/creators/me", async () => {
    verifyIdTokenMock.mockResolvedValue({
      uid: "uid_multi_creator",
      email: "multi@influnex.test",
      email_verified: true,
      role: "CREATOR",
    });
    getUserMock.mockResolvedValue({
      uid: "uid_multi_creator",
      email: "multi@influnex.test",
      displayName: "Zeynep Kaya",
      photoURL: "https://lh3.googleusercontent.com/a/test-photo",
    });
    whereGetMock.mockResolvedValue({ docs: [] });
    docSetMock.mockResolvedValue(undefined);
    docGetMock.mockImplementation((col: string, id: string) => {
      if (col === "influnex_users" && id === "uid_multi_creator") {
        return Promise.resolve({
          exists: true,
          data: () => ({ role: "CREATOR", status: "ACTIVE" }),
        });
      }
      return Promise.resolve({ exists: false, data: () => undefined });
    });

    const res = await upsertOwnProfile(
      new Request("https://www.influnex.com.tr/api/v1/creators/me", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer valid_token",
          origin: "https://www.influnex.com.tr",
        },
        body: JSON.stringify({
          displayName: "Zeynep Kaya",
          username: "zeynepkaya",
          citySlug: "istanbul",
          cityNameTr: "İstanbul",
          categorySlug: "guzellik-kozmetik",
          platform: "INSTAGRAM",
          followers: 54000,
          averageViews: 95000,
          socialUrl: "https://www.instagram.com/zeynepkaya",
          tiktokUrl: "https://www.tiktok.com/@zeynepkaya",
          youtubeUrl: "https://www.youtube.com/@zeynepkaya",
          xUrl: "https://x.com/zeynepkaya",
          linkedinUrl: "https://www.linkedin.com/in/zeynepkaya",
          websiteUrl: "https://zeynepkaya.com",
          customLinks: [
            {
              label: "Trendyol Koleksiyonum",
              url: "https://www.trendyol.com/koleksiyon/zeynep",
            },
            {
              label: "Shopier Mağazam",
              url: "https://www.shopier.com/zeynep",
            },
          ],
          cardTheme: "royal",
          phone: "0555 222 33 44",
          bio: "Güzellik & yaşam tarzı içerik üreticisi.",
        }),
      })
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      profile: Record<string, unknown>;
    };
    expect(body.ok).toBe(true);
    expect(body.profile.cardTheme).toBe("royal");
    expect(body.profile.socialLinks).toEqual({
      INSTAGRAM: "https://www.instagram.com/zeynepkaya",
      TIKTOK: "https://www.tiktok.com/@zeynepkaya",
      YOUTUBE: "https://www.youtube.com/@zeynepkaya",
      X: "https://x.com/zeynepkaya",
      LINKEDIN: "https://www.linkedin.com/in/zeynepkaya",
      WEBSITE: "https://zeynepkaya.com/",
    });
    expect(Array.isArray(body.profile.customLinks)).toBe(true);
    expect((body.profile.customLinks as Array<Record<string, unknown>>)).toHaveLength(2);
    expect(body.profile.platforms).toEqual(
      expect.arrayContaining(["INSTAGRAM", "TIKTOK", "YOUTUBE"])
    );
  });
});
