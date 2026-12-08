import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildProposalNotificationEmailContent } from "@/lib/email/proposalNotificationEmail";
import { getSmtpConfig } from "@/lib/email/smtp";

const {
  verifyIdTokenMock,
  getUserMock,
  sendMailMock,
  collections,
  resetDbMock,
} = vi.hoisted(() => {
  const store = new Map<string, Map<string, Record<string, unknown>>>();
  return {
    verifyIdTokenMock: vi.fn(),
    getUserMock: vi.fn(),
    sendMailMock: vi.fn(),
    collections: store,
    resetDbMock: () => store.clear(),
  };
});

vi.mock("nodemailer", () => ({
  default: {
    createTransport: vi.fn(() => ({
      sendMail: sendMailMock,
    })),
  },
}));

vi.mock("@/lib/firebase/admin", () => {
  const ensure = (name: string) => {
    let col = collections.get(name);
    if (!col) {
      col = new Map();
      collections.set(name, col);
    }
    return col;
  };
  const snap = (id: string, data: Record<string, unknown> | undefined) => ({
    id,
    exists: Boolean(data),
    data: () => (data ? structuredClone(data) : undefined),
    get: (field: string) => (data ? data[field] : undefined),
  });

  return {
    FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
    getInfluNexAdminServices: () => ({
      auth: {
        verifyIdToken: verifyIdTokenMock,
        getUser: getUserMock,
      },
      firestore: {
        collection: (name: string) => {
          const col = ensure(name);
          return {
            get: async () => {
              const docs = Array.from(col.entries()).map(([id, d]) => snap(id, d));
              return { empty: docs.length === 0, size: docs.length, docs };
            },
            where: (field: string, _op: string, val: unknown) => ({
              get: async () => {
                const docs = Array.from(col.entries())
                  .filter(([, d]) => d[field] === val)
                  .map(([id, d]) => snap(id, d));
                return { empty: docs.length === 0, size: docs.length, docs };
              },
            }),
            doc: (docId: string) => ({
              get: async () => snap(docId, col.get(docId)),
              set: async (
                data: Record<string, unknown>,
                opts?: { merge?: boolean }
              ) => {
                const existing = opts?.merge ? col.get(docId) || {} : {};
                col.set(docId, structuredClone({ ...existing, ...data }));
              },
            }),
          };
        },
      },
    }),
  };
});

import { POST as submitProposalRoute } from "@/app/api/v1/proposals/route";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";

describe("Campaign Proposal Notification Email (admin@influnex.com.tr)", () => {
  const origAdminPass = process.env.INFLUNEX_SMTP_ADMIN_PASS;
  const origPass = process.env.INFLUNEX_SMTP_PASS;
  const origAdminUser = process.env.INFLUNEX_SMTP_ADMIN_USER;

  beforeEach(() => {
    vi.clearAllMocks();
    resetDbMock();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
    process.env.INFLUNEX_SMTP_ADMIN_USER = "admin@influnex.com.tr";
    process.env.INFLUNEX_SMTP_PASS = "shared-pass-for-test";
    delete process.env.INFLUNEX_SMTP_ADMIN_PASS;
  });

  it("renders TR and EN proposal email templates with escaped pitch and panel CTA", () => {
    const trEmail = buildProposalNotificationEmailContent({
      toEmail: "marka@ornek.com",
      advertiserName: "Noir Parfüm",
      brandName: "Noir Parfüm",
      campaignTitle: "Noir Parfüm — UGC İş Birliği",
      campaignId: "cmp_1",
      proposalId: "prp_1",
      creatorDisplayName: "Gül Koç",
      creatorUsername: "guldkoc",
      priceMinorUnits: 350_000,
      currency: "TRY",
      deliveryDays: 3,
      pitchMessage: "Ürün <script>alert(1)</script> deneyim videosu hazırlayabilirim.",
      locale: "tr",
    });
    expect(trEmail.subject).toContain("Gül Koç (@guldkoc)");
    expect(trEmail.subject).toContain("Noir Parfüm");
    expect(trEmail.html).toContain("/tr/reklamveren/panel");
    expect(trEmail.html).toContain("/tr/influencer/guldkoc");
    expect(trEmail.html).toContain("admin@influnex.com.tr");
    expect(trEmail.html).not.toContain("<script>alert(1)</script>");
    expect(trEmail.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");

    const enEmail = buildProposalNotificationEmailContent({
      toEmail: "brand@example.com",
      brandName: "Acme Beauty",
      campaignTitle: "Winter Serum UGC Brief",
      campaignId: "cmp_2",
      proposalId: "prp_2",
      creatorDisplayName: "Jane Doe",
      creatorUsername: "janedoe",
      priceMinorUnits: 500_000,
      currency: "TRY",
      deliveryDays: 5,
      pitchMessage: "I can film an authentic 45s unboxing and review video.",
      locale: "en",
    });
    expect(enEmail.subject).toContain("New Campaign Proposal: Jane Doe (@janedoe)");
    expect(enEmail.html).toContain("/en/reklamveren/panel");
    expect(enEmail.html).toContain("/en/creators/janedoe");

    // Verify admin SMTP fallback & override behavior
    expect(getSmtpConfig("admin")).toMatchObject({
      user: "admin@influnex.com.tr",
      pass: "shared-pass-for-test",
    });
    process.env.INFLUNEX_SMTP_ADMIN_PASS = "dedicated-admin-pass";
    expect(getSmtpConfig("admin").pass).toBe("dedicated-admin-pass");

    process.env.INFLUNEX_SMTP_ADMIN_PASS = origAdminPass;
    process.env.INFLUNEX_SMTP_PASS = origPass;
    process.env.INFLUNEX_SMTP_ADMIN_USER = origAdminUser;
  });

  it("sends email from admin@influnex.com.tr to campaign advertiser on POST /api/v1/proposals", async () => {
    const campaignCol = new Map<string, Record<string, unknown>>();
    campaignCol.set("cmp_live_notify_1", {
      id: "cmp_live_notify_1",
      tenantId: "influnex",
      advertiserId: "adv_noir_uid",
      brandName: "Noir Parfüm",
      title: "Noir K3 UGC Tanıtımı",
      status: "OPEN",
      budgetMinorUnits: 500_000,
      deliveryDeadline: "2026-12-29",
      applicationDeadline: "2026-12-22",
      categorySlug: "kozmetik",
      requestedPlatforms: ["UGC"],
      requestedContentType: "UGC Video",
      description: "Ürün deneyim videosu kapsamında içerik üreticisi iş birliği ilanı.",
      productOrService: "Noir K3 Parfüm",
      targetAudience: "18-45 kadın",
      usageRights: "30 gün organik",
      brandRules: "#reklam etiketi zorunludur.",
      createdAt: "2026-12-08T10:00:00.000Z",
    });
    collections.set("influnex_campaigns", campaignCol);

    const usersCol = new Map<string, Record<string, unknown>>();
    usersCol.set("adv_noir_uid", {
      uid: "adv_noir_uid",
      tenantId: "influnex",
      role: "ADVERTISER",
      email: "melayrakozmetik@gmail.com",
      displayName: "Noir Parfüm Ekibi",
    });
    collections.set("influnex_users", usersCol);

    // A proposal is signed with the creator's own approved profile.
    collections.set(
      "influnex_publicCreatorProfiles",
      new Map([
        [
          "cr_creator_1",
          {
            id: "cr_creator_1",
            tenantId: "influnex",
            username: "guldkoc",
            displayName: "Gül Koç",
            status: "APPROVED",
          },
        ],
      ])
    );

    verifyIdTokenMock.mockResolvedValue({
      uid: "cr_creator_1",
      email: "yayinci@ornek.com",
      email_verified: true,
      role: "CREATOR",
    });
    sendMailMock.mockResolvedValueOnce({ messageId: "<proposal-1@influnex.com.tr>" });

    const res = await submitProposalRoute(
      new Request("https://www.influnex.com.tr/api/v1/proposals", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer creator-token",
          "content-type": "application/json",
          "x-influnex-locale": "tr",
        },
        body: JSON.stringify({
          campaignId: "cmp_live_notify_1",
          creatorUsername: "guldkoc",
          creatorDisplayName: "Gül Koç",
          priceMinorUnits: 350_000,
          deliveryDays: 3,
          pitchMessage: "Noir K3 parfümünüz için 45 sn stüdyo ışıklı UGC videosu hazırlayabilirim.",
        }),
      })
    );

    expect(res.status).toBe(201);
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: '"InfluNex" <admin@influnex.com.tr>',
        replyTo: "admin@influnex.com.tr",
        to: "melayrakozmetik@gmail.com",
        subject: expect.stringContaining("Gül Koç (@guldkoc)"),
      })
    );

    // Duplicate PENDING proposal returns 409 and MUST NOT send a duplicate email
    const dupRes = await submitProposalRoute(
      new Request("https://www.influnex.com.tr/api/v1/proposals", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer creator-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          campaignId: "cmp_live_notify_1",
          creatorUsername: "guldkoc",
          creatorDisplayName: "Gül Koç",
          priceMinorUnits: 350_000,
          deliveryDays: 3,
          pitchMessage: "Tekrar gönderim denemesi, engellenmeli ve mail atılmamalı.",
        }),
      })
    );
    expect(dupRes.status).toBe(409);
    expect(sendMailMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to Firebase Auth email and keeps proposal creation successful even if SMTP fails", async () => {
    const campaignCol = new Map<string, Record<string, unknown>>();
    campaignCol.set("cmp_live_auth_fallback", {
      id: "cmp_live_auth_fallback",
      tenantId: "influnex",
      advertiserId: "adv_auth_only_uid",
      brandName: "Fallback Marka",
      title: "Sonbahar Koleksiyon Kampanyası",
      status: "OPEN",
      budgetMinorUnits: 750_000,
      deliveryDeadline: "2026-12-30",
      applicationDeadline: "2026-12-25",
      categorySlug: "moda",
      requestedPlatforms: ["INSTAGRAM"],
      requestedContentType: "Reels",
      description: "Sonbahar koleksiyonu Reels çekim iş birliği ilanı.",
      productOrService: "Sonbahar Kaban",
      targetAudience: "20-40 yaş",
      usageRights: "60 gün",
      brandRules: "#reklam",
      createdAt: "2026-12-08T11:00:00.000Z",
    });
    collections.set("influnex_campaigns", campaignCol);

    // A proposal is signed with the creator's own approved profile.
    collections.set(
      "influnex_publicCreatorProfiles",
      new Map([
        [
          "cr_creator_2",
          {
            id: "cr_creator_2",
            tenantId: "influnex",
            username: "creator2",
            displayName: "İçerik Üreticisi 2",
            status: "APPROVED",
          },
        ],
      ])
    );

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "cr_creator_2",
      email: "creator2@ornek.com",
      email_verified: true,
      role: "CREATOR",
    });
    getUserMock.mockResolvedValueOnce({
      email: "fallback-brand@ornek.com",
      displayName: "Fallback Yetkili",
    });
    sendMailMock.mockRejectedValueOnce(new Error("SMTP temporarily unavailable"));

    const res = await submitProposalRoute(
      new Request("https://www.influnex.com.tr/api/v1/proposals", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer creator-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          campaignId: "cmp_live_auth_fallback",
          creatorUsername: "creator2",
          creatorDisplayName: "İçerik Üreticisi 2",
          priceMinorUnits: 400_000,
          deliveryDays: 4,
          pitchMessage: "Moda koleksiyonunuz için estetik dış çekim Reels videosu sunuyorum.",
        }),
      })
    );

    expect(res.status).toBe(201);
    expect(getUserMock).toHaveBeenCalledWith("adv_auth_only_uid");
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: '"InfluNex" <admin@influnex.com.tr>',
        to: "fallback-brand@ornek.com",
      })
    );
  });
});
