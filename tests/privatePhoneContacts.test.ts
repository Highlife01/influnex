import { beforeEach, describe, expect, it, vi } from "vitest";
import { SUPER_ADMIN_EMAIL } from "@/lib/auth/roles";
import {
  buildTelHref,
  formatPhoneDisplay,
  normalizePhoneNumber,
} from "@/lib/contact/phone";
import { UserRegistrationSchema } from "@/lib/validators/schemas";

const {
  verifyIdTokenMock,
  getUserMock,
  setCustomUserClaimsMock,
  whereGetMock,
  docGetMock,
  docSetMock,
  docDeleteMock,
  collectionGetMock,
  sendWelcomeEmailMock,
} = vi.hoisted(() => ({
  verifyIdTokenMock: vi.fn(),
  getUserMock: vi.fn(),
  setCustomUserClaimsMock: vi.fn(),
  whereGetMock: vi.fn(),
  docGetMock: vi.fn(),
  docSetMock: vi.fn(),
  docDeleteMock: vi.fn(),
  collectionGetMock: vi.fn(),
  sendWelcomeEmailMock: vi.fn(),
}));

vi.mock("@/lib/firebase/admin", () => ({
  FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
  getInfluNexAdminServices: () => ({
    auth: {
      verifyIdToken: verifyIdTokenMock,
      getUser: getUserMock,
      setCustomUserClaims: setCustomUserClaimsMock,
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
          delete: () => docDeleteMock(name, docId),
        }),
      }),
    },
  }),
}));

vi.mock("@/lib/email/welcomeEmail", () => ({
  sendWelcomeEmailViaSmtp: sendWelcomeEmailMock,
}));

import { POST as syncAuthProfile } from "@/app/api/auth/profile/route";
import {
  GET as getAdminWorkspace,
  POST as postAdminWorkspace,
} from "@/app/api/v1/admin/workspace/route";
import { POST as upsertAdvertiserContact } from "@/app/api/v1/advertisers/me/route";
import { POST as upsertCreatorProfile } from "@/app/api/v1/creators/me/route";
import { mergeRemoteCreators } from "@/components/dashboard/dashboardTypes";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";

describe("Private Phone Collection & SuperAdmin-Only Visibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetApiRateLimitBuckets();
  });

  it("normalizes and formats Turkish and international phone numbers while rejecting invalid input", () => {
    expect(normalizePhoneNumber("0551 454 94 32")).toBe("+905514549432");
    expect(normalizePhoneNumber("+90 (551) 454-94-32")).toBe("+905514549432");
    expect(normalizePhoneNumber("5514549432")).toBe("+905514549432");
    expect(normalizePhoneNumber("0090 212 555 11 22")).toBe("+902125551122");
    expect(normalizePhoneNumber("+44 7911 123456")).toBe("+447911123456");

    expect(normalizePhoneNumber("12345")).toBeNull();
    expect(normalizePhoneNumber("05555555555")).toBeNull();
    expect(normalizePhoneNumber("telefon-yok")).toBeNull();

    expect(formatPhoneDisplay("+905514549432")).toBe("0551 454 94 32");
    expect(buildTelHref("0551 454 94 32")).toBe("tel:+905514549432");

    const invalidReg = UserRegistrationSchema.safeParse({
      email: "marka@ornek.com",
      displayName: "Örnek Marka",
      role: "ADVERTISER",
      phone: "123",
      acceptedTermsVersion: "v1.1",
    });
    expect(invalidReg.success).toBe(false);

    const validReg = UserRegistrationSchema.safeParse({
      email: "marka@ornek.com",
      displayName: "Örnek Marka",
      role: "ADVERTISER",
      phone: "0551 454 94 32",
      acceptedTermsVersion: "v1.1",
    });
    expect(validReg.success).toBe(true);
  });

  it("persists creator phone only in private collections on /api/v1/creators/me and never in publicCreatorProfiles", async () => {
    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "creator_phone_1",
      email: "yayinci@ornek.com",
      email_verified: true,
      role: "CREATOR",
    });
    whereGetMock.mockResolvedValue({ docs: [] });
    docGetMock.mockResolvedValueOnce({ exists: false });
    getUserMock.mockResolvedValueOnce({
      email: "yayinci@ornek.com",
      photoURL: null,
    });
    docSetMock.mockResolvedValue(undefined);

    const badRes = await upsertCreatorProfile(
      new Request("https://www.influnex.com.tr/api/v1/creators/me", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer creator-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          displayName: "Test Üretici",
          username: "testuretici",
          citySlug: "istanbul",
          cityNameTr: "İstanbul",
          categorySlug: "guzellik",
          platform: "INSTAGRAM",
          followers: 5000,
          phone: "1234",
        }),
      })
    );
    expect(badRes.status).toBe(400);

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "creator_phone_1",
      email: "yayinci@ornek.com",
      email_verified: true,
      role: "CREATOR",
    });

    const okRes = await upsertCreatorProfile(
      new Request("https://www.influnex.com.tr/api/v1/creators/me", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer creator-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          displayName: "Test Üretici",
          username: "testuretici",
          citySlug: "istanbul",
          cityNameTr: "İstanbul",
          categorySlug: "guzellik",
          platform: "INSTAGRAM",
          followers: 5000,
          phone: "0551 454 94 32",
        }),
      })
    );

    expect(okRes.status).toBe(200);
    const body = await okRes.json();
    expect(body.profile).not.toHaveProperty("phone");
    expect(body.privatePhone).toBe("+905514549432");

    const publicCalls = docSetMock.mock.calls.filter(
      ([col]) => col === "influnex_publicCreatorProfiles"
    );
    expect(publicCalls).toHaveLength(1);
    expect(publicCalls[0]?.[2]).not.toHaveProperty("phone");

    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_privateCreatorProfiles",
      "creator_phone_1",
      expect.objectContaining({
        creatorId: "creator_phone_1",
        tenantId: "influnex",
        phone: "+905514549432",
        privateEmail: "yayinci@ornek.com",
      }),
      { merge: true }
    );
    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_users",
      "creator_phone_1",
      expect.objectContaining({
        uid: "creator_phone_1",
        tenantId: "influnex",
        phone: "+905514549432",
      }),
      { merge: true }
    );
  });

  it("allows only ADVERTISER or ADMIN to save advertiser contact phone on /api/v1/advertisers/me", async () => {
    const unauthRes = await upsertAdvertiserContact(
      new Request("https://www.influnex.com.tr/api/v1/advertisers/me", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          "content-type": "application/json",
        },
        body: JSON.stringify({ phone: "05514549432" }),
      })
    );
    expect(unauthRes.status).toBe(401);

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "creator_1",
      email: "cr@ornek.com",
      email_verified: true,
      role: "CREATOR",
    });
    const creatorForbidden = await upsertAdvertiserContact(
      new Request("https://www.influnex.com.tr/api/v1/advertisers/me", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer creator-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({ phone: "05514549432" }),
      })
    );
    expect(creatorForbidden.status).toBe(403);

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "adv_phone_1",
      email: "marka@firma.com",
      email_verified: true,
      role: "ADVERTISER",
    });
    getUserMock.mockResolvedValueOnce({
      email: "marka@firma.com",
      displayName: "Anadolu Kozmetik",
    });
    docSetMock.mockResolvedValue(undefined);

    const okRes = await upsertAdvertiserContact(
      new Request("https://www.influnex.com.tr/api/v1/advertisers/me", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer adv-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          brandName: "Anadolu Kozmetik",
          phone: "0551 454 94 32",
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const json = await okRes.json();
    expect(json.phone).toBe("+905514549432");

    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_advertiserProfiles",
      "adv_phone_1",
      expect.objectContaining({
        advertiserId: "adv_phone_1",
        tenantId: "influnex",
        phone: "+905514549432",
        brandName: "Anadolu Kozmetik",
      }),
      { merge: true }
    );
    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_users",
      "adv_phone_1",
      expect.objectContaining({
        uid: "adv_phone_1",
        tenantId: "influnex",
        phone: "+905514549432",
        displayName: "Anadolu Kozmetik",
      }),
      { merge: true }
    );
    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_adminAuditLogs",
      expect.any(String),
      expect.objectContaining({
        endpoint: "/api/v1/advertisers/me",
        actorUid: "adv_phone_1",
        action: "UPSERT_OWN_ADVERTISER_CONTACT",
        tenantId: "influnex",
      }),
      undefined
    );
  });

  it("saves signup phone during /api/auth/profile without leaking to publicCreatorProfiles", async () => {
    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "new_creator_uid",
      email: "yeni@ornek.com",
      email_verified: false,
      firebase: { sign_in_provider: "password" },
    });
    docGetMock.mockResolvedValueOnce({ exists: false, get: () => undefined });
    docGetMock.mockResolvedValueOnce({ exists: false });
    getUserMock.mockResolvedValueOnce({
      displayName: "Yeni Üretici",
      photoURL: null,
      customClaims: {},
    });
    setCustomUserClaimsMock.mockResolvedValueOnce(undefined);
    docSetMock.mockResolvedValue(undefined);
    sendWelcomeEmailMock.mockResolvedValueOnce({ sent: false });

    const res = await syncAuthProfile(
      new Request("https://www.influnex.com.tr/api/auth/profile", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer signup-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          role: "CREATOR",
          displayName: "Yeni Üretici",
          socialHandle: "@yeniuretici",
          phone: "0551 454 94 32",
          birthYear: 1998,
        }),
      })
    );
    expect(res.status).toBe(200);
    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_users",
      "new_creator_uid",
      expect.objectContaining({
        phone: "+905514549432",
      }),
      { merge: true }
    );
    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_privateCreatorProfiles",
      "new_creator_uid",
      expect.objectContaining({
        creatorId: "new_creator_uid",
        phone: "+905514549432",
      }),
      { merge: true }
    );

    const publicCalls = docSetMock.mock.calls.filter(
      ([col]) => col === "influnex_publicCreatorProfiles"
    );
    expect(publicCalls).toHaveLength(1);
    expect(publicCalls[0]?.[2]).not.toHaveProperty("phone");
  });

  it("exposes creator and advertiser phones ONLY to verified SuperAdmin in /api/v1/admin/workspace", async () => {
    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "creator_1",
      email: "cr@ornek.com",
      email_verified: true,
      role: "CREATOR",
    });
    const creatorForbidden = await getAdminWorkspace(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        headers: { authorization: "Bearer creator-token" },
      })
    );
    expect(creatorForbidden.status).toBe(403);

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "adv_1",
      email: "adv@ornek.com",
      email_verified: true,
      role: "ADVERTISER",
    });
    const advForbidden = await getAdminWorkspace(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        headers: { authorization: "Bearer adv-token" },
      })
    );
    expect(advForbidden.status).toBe(403);

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "superadmin_uid",
      email: SUPER_ADMIN_EMAIL,
      email_verified: true,
    });
    collectionGetMock.mockImplementation(async (name: string) => {
      if (name === "influnex_privateCreatorProfiles") {
        return {
          docs: [
            {
              id: "cr_uid_1",
              data: () => ({
                privateEmail: "cr@ornek.com",
                phone: "+905321112233",
              }),
            },
          ],
        };
      }
      if (name === "influnex_advertiserProfiles") {
        return {
          docs: [
            {
              id: "adv_uid_1",
              data: () => ({
                phone: "+905449998877",
              }),
            },
          ],
        };
      }
      if (name === "influnex_users") {
        return {
          docs: [
            {
              id: "cr_uid_1",
              data: () => ({
                role: "CREATOR",
                email: "cr@ornek.com",
                displayName: "Creator 1",
                createdAt: "2026-12-09T00:00:00Z",
              }),
            },
            {
              id: "adv_uid_1",
              data: () => ({
                role: "ADVERTISER",
                email: "adv@ornek.com",
                displayName: "Brand 1",
                createdAt: "2026-12-09T00:01:00Z",
              }),
            },
          ],
        };
      }
      return { docs: [] };
    });

    const superRes = await getAdminWorkspace(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        headers: { authorization: "Bearer superadmin-token" },
      })
    );
    expect(superRes.status).toBe(200);
    const data = await superRes.json();
    expect(data.privatePhones).toEqual({ cr_uid_1: "+905321112233" });
    expect(data.advertiserPhones).toEqual({ adv_uid_1: "+905449998877" });
    expect(data.users.find((u: { uid: string }) => u.uid === "cr_uid_1")?.phone).toBe(
      "+905321112233"
    );
    expect(data.users.find((u: { uid: string }) => u.uid === "adv_uid_1")?.phone).toBe(
      "+905449998877"
    );

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "superadmin_uid",
      email: SUPER_ADMIN_EMAIL,
      email_verified: true,
    });
    docSetMock.mockResolvedValueOnce(undefined);
    const savePhoneRes = await postAdminWorkspace(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer superadmin-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          action: "UPSERT_CREATOR_PHONE",
          creatorId: "cr_uid_1",
          privatePhone: "0551 454 94 32",
        }),
      })
    );
    expect(savePhoneRes.status).toBe(200);
    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_privateCreatorProfiles",
      "cr_uid_1",
      expect.objectContaining({
        creatorId: "cr_uid_1",
        phone: "+905514549432",
      }),
      { merge: true }
    );
  });

  it("preserves unified Gül Koç displayName on Google SuperAdmin login and deduplicates guldkoc across mergeRemoteCreators", async () => {
    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "jU8Kzu4IoFULfPgyvSo63Pumeeh1",
      email: "guldanekoc04@gmail.com",
      email_verified: true,
      name: "Güldane Koç",
      firebase: { sign_in_provider: "google.com" },
    });
    docGetMock.mockResolvedValueOnce({
      exists: true,
      get: (field: string) =>
        field === "role"
          ? "ADMIN"
          : field === "displayName"
            ? "Gül Koç"
            : undefined,
    });
    getUserMock.mockResolvedValueOnce({
      displayName: "Gül Koç",
      photoURL: null,
      customClaims: { role: "ADMIN", admin: true },
    });
    setCustomUserClaimsMock.mockResolvedValueOnce(undefined);
    docSetMock.mockResolvedValue(undefined);

    const authRes = await syncAuthProfile(
      new Request("https://www.influnex.com.tr/api/auth/profile", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer gul-google-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({ role: "ADVERTISER" }),
      })
    );
    expect(authRes.status).toBe(200);
    const authJson = await authRes.json();
    expect(authJson.role).toBe("ADMIN");
    expect(docSetMock).toHaveBeenCalledWith(
      "influnex_users",
      "jU8Kzu4IoFULfPgyvSo63Pumeeh1",
      expect.objectContaining({
        role: "ADMIN",
        email: "guldanekoc04@gmail.com",
        displayName: "Gül Koç",
      }),
      { merge: true }
    );

    const merged = mergeRemoteCreators(
      [
        {
          id: "jU8Kzu4IoFULfPgyvSo63Pumeeh1",
          displayName: "Gül Koç",
          username: "guldkoc",
          cityNameTr: "Adana",
          categorySlugs: ["guzellik", "moda"],
          primaryPlatform: "INSTAGRAM",
          platforms: ["INSTAGRAM", "TIKTOK", "UGC"],
          totalFollowers: 11000,
          averageEngagementRate: 5.8,
          isInfluencerLeader: true,
          socialProfileUrl: "https://www.instagram.com/guldkoc/",
          socialLinks: {
            INSTAGRAM: "https://www.instagram.com/guldkoc/",
            TIKTOK: "https://www.tiktok.com/@guldkoc",
          },
          status: "APPROVED",
        },
      ],
      { jU8Kzu4IoFULfPgyvSo63Pumeeh1: "guldanekoc04@gmail.com" },
      { jU8Kzu4IoFULfPgyvSo63Pumeeh1: "+905514549432" }
    );

    const gulEntries = merged.filter((c) => c.username === "guldkoc");
    expect(gulEntries).toHaveLength(1);
    expect(gulEntries[0]).toMatchObject({
      id: "jU8Kzu4IoFULfPgyvSo63Pumeeh1",
      name: "Gül Koç",
      username: "guldkoc",
      followers: 11000,
      email: "guldanekoc04@gmail.com",
      phone: "+905514549432",
      isLeader: true,
    });
  });
});
