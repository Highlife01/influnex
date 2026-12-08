import { beforeEach, describe, expect, it, vi } from "vitest";
import { SUPER_ADMIN_EMAIL } from "@/lib/auth/roles";

const {
  verifyIdTokenMock,
  getUserMock,
  setCustomUserClaimsMock,
  docGetMock,
  docSetMock,
  sendWelcomeEmailMock,
} = vi.hoisted(() => ({
  verifyIdTokenMock: vi.fn(),
  getUserMock: vi.fn(),
  setCustomUserClaimsMock: vi.fn(),
  docGetMock: vi.fn(),
  docSetMock: vi.fn(),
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
        doc: (docId: string) => ({
          get: () => docGetMock(name, docId),
          set: (data: unknown, opts?: unknown) =>
            docSetMock(name, docId, data, opts),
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
  resetApiRateLimitBuckets,
  verifyApiMutationRequest,
  verifyApiTokenRequest,
} from "@/lib/security/apiGuard";

describe("Auth profile sync and verification guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetApiRateLimitBuckets();
  });

  it("allows unverified CREATOR and ADVERTISER tokens on /api/auth/profile and standard guards", async () => {
    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "adv_email_1",
      email: "marka-kayit@example.com",
      email_verified: false,
      firebase: { sign_in_provider: "password" },
    });
    docGetMock.mockResolvedValueOnce({
      exists: false,
      get: () => undefined,
    });
    getUserMock.mockResolvedValueOnce({
      displayName: "Yeni Marka",
      photoURL: null,
      customClaims: {},
    });
    setCustomUserClaimsMock.mockResolvedValueOnce(undefined);
    docSetMock.mockResolvedValue(undefined);
    sendWelcomeEmailMock.mockResolvedValueOnce({
      sent: false,
      reason: "SMTP_NOT_CONFIGURED",
    });

    const profileRes = await syncAuthProfile(
      new Request("https://www.influnex.com.tr/api/auth/profile", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer adv-email-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({ role: "ADVERTISER", displayName: "Yeni Marka" }),
      })
    );
    expect(profileRes.status).toBe(200);
    expect(setCustomUserClaimsMock).toHaveBeenCalledWith(
      "adv_email_1",
      expect.objectContaining({ role: "ADVERTISER", admin: false })
    );

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "adv_email_1",
      email: "marka-kayit@example.com",
      email_verified: false,
      role: "ADVERTISER",
    });
    const mutationGuard = await verifyApiMutationRequest(
      new Request("https://www.influnex.com.tr/api/v1/campaigns", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer adv-email-token",
        },
      }),
      {
        endpoint: "/api/v1/campaigns",
        action: "CREATE_CAMPAIGN",
        allowedRoles: ["ADVERTISER", "ADMIN"],
      }
    );
    expect(mutationGuard.allowed).toBe(true);
  });

  it("blocks unverified SuperAdmin and ADMIN accounts with 403 on both profile sync and API guards", async () => {
    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "superadmin_unverified",
      email: SUPER_ADMIN_EMAIL,
      email_verified: false,
    });
    docGetMock.mockResolvedValueOnce({
      exists: true,
      get: () => "ADMIN",
    });

    const blockedProfileRes = await syncAuthProfile(
      new Request("https://www.influnex.com.tr/api/auth/profile", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer unverified-superadmin",
          "content-type": "application/json",
        },
        body: JSON.stringify({ role: "ADVERTISER" }),
      })
    );
    expect(blockedProfileRes.status).toBe(403);
    expect(setCustomUserClaimsMock).not.toHaveBeenCalled();

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "superadmin_unverified",
      email: SUPER_ADMIN_EMAIL,
      email_verified: false,
    });
    const blockedAdminGuard = await verifyApiTokenRequest(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        headers: { authorization: "Bearer unverified-superadmin" },
      }),
      { allowedRoles: ["ADMIN"] }
    );
    expect(blockedAdminGuard.allowed).toBe(false);
    if (!blockedAdminGuard.allowed) {
      expect(blockedAdminGuard.status).toBe(403);
      expect(blockedAdminGuard.error).toBe("VERIFIED_EMAIL_REQUIRED");
    }

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "admin_claim_unverified",
      email: "admin-claim@example.com",
      email_verified: false,
      role: "ADMIN",
    });
    const blockedClaimAdminGuard = await verifyApiTokenRequest(
      new Request("https://www.influnex.com.tr/api/v1/creators/me", {
        headers: { authorization: "Bearer unverified-admin-claim" },
      }),
      {
        allowedRoles: ["CREATOR", "ADMIN"],
        requireVerifiedEmail: false,
      }
    );
    expect(blockedClaimAdminGuard.allowed).toBe(false);
    if (!blockedClaimAdminGuard.allowed) {
      expect(blockedClaimAdminGuard.status).toBe(403);
      expect(blockedClaimAdminGuard.error).toBe("VERIFIED_EMAIL_REQUIRED");
    }

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "creator_unverified_explicit",
      email: "yeniyayinci@example.com",
      email_verified: false,
      role: "CREATOR",
    });
    const blockedExplicitGuard = await verifyApiTokenRequest(
      new Request("https://www.influnex.com.tr/api/v1/creators/me", {
        headers: { authorization: "Bearer unverified-creator" },
      }),
      {
        allowedRoles: ["CREATOR", "ADMIN"],
        requireVerifiedEmail: true,
      }
    );
    expect(blockedExplicitGuard.allowed).toBe(false);
    if (!blockedExplicitGuard.allowed) {
      expect(blockedExplicitGuard.status).toBe(403);
      expect(blockedExplicitGuard.error).toBe("VERIFIED_EMAIL_REQUIRED");
    }
  });

  it("assigns ADMIN claims and workspace access to verified guldanekoc04@gmail.com", async () => {
    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "gul_superadmin_uid",
      email: "guldanekoc04@gmail.com",
      email_verified: true,
      name: "Gül Koç",
      firebase: { sign_in_provider: "google.com" },
    });
    docGetMock.mockResolvedValueOnce({
      exists: false,
      get: () => undefined,
    });
    getUserMock.mockResolvedValueOnce({
      displayName: "Gül Koç",
      photoURL: null,
      customClaims: {},
    });
    setCustomUserClaimsMock.mockResolvedValueOnce(undefined);
    docSetMock.mockResolvedValue(undefined);

    const profileRes = await syncAuthProfile(
      new Request("https://www.influnex.com.tr/api/auth/profile", {
        method: "POST",
        headers: {
          origin: "https://www.influnex.com.tr",
          authorization: "Bearer gul-google-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({ role: "CREATOR", displayName: "Gül Koç" }),
      })
    );
    expect(profileRes.status).toBe(200);
    const profileJson = await profileRes.json();
    expect(profileJson.role).toBe("ADMIN");
    expect(profileJson.dashboardPath).toBe("/tr/yonetim");
    expect(setCustomUserClaimsMock).toHaveBeenCalledWith(
      "gul_superadmin_uid",
      expect.objectContaining({ role: "ADMIN", admin: true })
    );

    verifyIdTokenMock.mockResolvedValueOnce({
      uid: "gul_superadmin_uid",
      email: "guldanekoc04@gmail.com",
      email_verified: true,
    });
    const adminGuard = await verifyApiTokenRequest(
      new Request("https://www.influnex.com.tr/api/v1/admin/workspace", {
        headers: { authorization: "Bearer gul-google-token" },
      }),
      { allowedRoles: ["ADMIN"] }
    );
    expect(adminGuard).toEqual({
      allowed: true,
      actorUid: "gul_superadmin_uid",
      actorRole: "ADMIN",
      emailVerified: true,
    });
  });
});
