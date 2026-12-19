import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildWelcomeEmailContent } from "@/lib/email/welcomeEmail";

const {
  verifyIdTokenMock,
  getDocMock,
  setDocMock,
  sendWelcomeMock,
} = vi.hoisted(() => ({
  verifyIdTokenMock: vi.fn(),
  getDocMock: vi.fn(),
  setDocMock: vi.fn(),
  sendWelcomeMock: vi.fn(),
}));

vi.mock("@/lib/firebase/admin", () => ({
  FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
  getInfluNexAdminServices: () => ({
    auth: { verifyIdToken: verifyIdTokenMock },
    firestore: {
      collection: () => ({
        doc: () => ({
          get: getDocMock,
          set: setDocMock,
        }),
      }),
    },
  }),
}));

vi.mock("@/lib/email/welcomeEmail", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/email/welcomeEmail")>();
  return {
    ...actual,
    sendWelcomeEmailViaSmtp: sendWelcomeMock,
  };
});

import { POST } from "@/app/api/auth/welcome/route";

describe("Automatic Welcome Email System (/api/auth/welcome)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders role-specific TR and EN welcome templates with support addresses", () => {
    const creatorMail = buildWelcomeEmailContent({
      toEmail: "berfinguler97@gmail.com",
      displayName: "Berfin Güler",
      role: "CREATOR",
      locale: "tr",
      cityName: "Balıkesir",
      categoryName: "Kozmetik",
    });
    expect(creatorMail.subject).toContain("Berfin");
    expect(creatorMail.text).toContain("info@influnex.com.tr");
    expect(creatorMail.text).toContain("admin@influnex.com.tr");
    expect(creatorMail.html).toContain("/tr/yayinci/panel");

    const brandMail = buildWelcomeEmailContent({
      toEmail: "marka@ornek.com",
      displayName: "Anadolu Kozmetik",
      role: "ADVERTISER",
      locale: "tr",
    });
    expect(brandMail.subject).toContain("Anadolu");
    expect(brandMail.html).toContain("/tr/reklamveren/panel");

    const enMail = buildWelcomeEmailContent({
      toEmail: "jane@example.com",
      displayName: "Jane Doe",
      role: "CREATOR",
      locale: "en",
    });
    expect(enMail.subject).toContain("Welcome to InfluNex, Jane");
    expect(enMail.html).toContain("/en/yayinci/panel");
  });

  it("rejects unauthenticated requests with 401", async () => {
    const res = await POST(
      new Request("https://www.influnex.com.tr/api/auth/welcome", {
        method: "POST",
      })
    );
    expect(res.status).toBe(401);
  });

  it("sends welcome email once and enforces idempotency on repeat calls", async () => {
    verifyIdTokenMock.mockResolvedValue({
      uid: "creator_123",
      email: "yeni@ornek.com",
      email_verified: true,
      name: "Ayşe Demir",
    });

    // First call: not sent yet
    getDocMock.mockResolvedValueOnce({
      exists: true,
      data: () => ({ role: "CREATOR", displayName: "Ayşe Demir" }),
    });
    setDocMock.mockResolvedValue(undefined);
    sendWelcomeMock.mockResolvedValueOnce({
      sent: true,
      messageId: "<msg-1@influnex.com.tr>",
    });

    const firstRes = await POST(
      new Request("https://www.influnex.com.tr/api/auth/welcome", {
        method: "POST",
        headers: {
          authorization: "Bearer valid-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({ role: "CREATOR" }),
      })
    );
    expect(firstRes.status).toBe(200);
    const firstJson = await firstRes.json();
    expect(firstJson.sent).toBe(true);
    expect(sendWelcomeMock).toHaveBeenCalledTimes(1);

    // Second call: alreadySent -> SMTP must NOT be called again
    getDocMock.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        role: "CREATOR",
        welcomeEmailSentAt: "2026-12-07T17:45:00.000Z",
      }),
    });

    const secondRes = await POST(
      new Request("https://www.influnex.com.tr/api/auth/welcome", {
        method: "POST",
        headers: {
          authorization: "Bearer valid-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({ role: "CREATOR" }),
      })
    );
    expect(secondRes.status).toBe(200);
    const secondJson = await secondRes.json();
    expect(secondJson.alreadySent).toBe(true);
    expect(sendWelcomeMock).toHaveBeenCalledTimes(1);
  });

  it("clears the optimistic welcomeEmailSentAt lock when SMTP throws or skips so retries succeed", async () => {
    verifyIdTokenMock.mockResolvedValue({
      uid: "creator_retry",
      email: "retry@ornek.com",
      email_verified: true,
      name: "Deneme Üye",
    });
    getDocMock.mockResolvedValueOnce({
      exists: true,
      data: () => ({ role: "CREATOR", displayName: "Deneme Üye" }),
    });
    setDocMock.mockResolvedValue(undefined);
    sendWelcomeMock.mockRejectedValueOnce(new Error("SMTP timeout"));

    const failedRes = await POST(
      new Request("https://www.influnex.com.tr/api/auth/welcome", {
        method: "POST",
        headers: {
          authorization: "Bearer valid-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({ role: "CREATOR" }),
      })
    );
    expect(failedRes.status).toBe(500);
    expect(setDocMock).toHaveBeenLastCalledWith(
      { welcomeEmailSentAt: null },
      { merge: true }
    );
  });
});
