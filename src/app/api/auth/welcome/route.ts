import { NextResponse } from "next/server";
import { z } from "zod";
import { INITIAL_CATEGORIES, INITIAL_CITIES } from "@/lib/data/catalog";
import { sendWelcomeEmailViaSmtp } from "@/lib/email/welcomeEmail";
import {
  FirebaseAdminConfigurationError,
  getInfluNexAdminServices,
} from "@/lib/firebase/admin";
import { isSuperAdminEmail } from "@/lib/auth/roles";
import {
  allowClientRequest,
  createRateLimiter,
  getClientRateKeys,
} from "@/lib/security/rateLimit";
import type { SupportedLocale } from "@/lib/types/domain";

export const runtime = "nodejs";

const welcomeRequestSchema = z.object({
  role: z.enum(["CREATOR", "ADVERTISER"]).optional(),
  displayName: z.string().max(120).optional(),
  citySlug: z.string().max(80).optional(),
  primaryCategory: z.string().max(80).optional(),
  locale: z.enum(["tr", "en"]).optional(),
});

const WELCOME_WINDOW_MS = 10 * 60_000;
const MAX_WELCOME_REQUESTS_PER_WINDOW = 5;
const welcomeLimiter = createRateLimiter();

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";

  if (!idToken) {
    return NextResponse.json({ error: "AUTH_TOKEN_REQUIRED" }, { status: 401 });
  }
  if (
    !allowClientRequest(
      welcomeLimiter,
      "/api/auth/welcome",
      getClientRateKeys(request),
      MAX_WELCOME_REQUESTS_PER_WINDOW,
      WELCOME_WINDOW_MS
    )
  ) {
    return NextResponse.json({ error: "RATE_LIMIT_EXCEEDED" }, { status: 429 });
  }

  const parsed = welcomeRequestSchema.safeParse(
    await request.json().catch(() => ({}))
  );
  const body = parsed.success ? parsed.data : {};

  let services: ReturnType<typeof getInfluNexAdminServices>;
  try {
    services = getInfluNexAdminServices();
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { ok: false, error: "ADMIN_NOT_CONFIGURED" },
        { status: 503 }
      );
    }
    return NextResponse.json({ ok: false, error: "INTERNAL_ERROR" }, { status: 500 });
  }

  let decodedToken;
  try {
    decodedToken = await services.auth.verifyIdToken(idToken, true);
  } catch {
    return NextResponse.json({ error: "INVALID_TOKEN" }, { status: 401 });
  }

  const email = decodedToken.email?.trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ error: "EMAIL_REQUIRED" }, { status: 400 });
  }

  // Do not send marketing welcome emails to SuperAdmin login
  if (isSuperAdminEmail(email)) {
    return NextResponse.json({ ok: true, skipped: "SUPERADMIN" });
  }

  // Anyone can type any address at signup. Mail goes out only once the owner has proven it is theirs.
  if (decodedToken.email_verified !== true) {
    return NextResponse.json({
      ok: true,
      sent: false,
      skipped: "EMAIL_NOT_VERIFIED",
    });
  }
  if (
    !welcomeLimiter.allow(
      `/api/auth/welcome:uid:${decodedToken.uid}`,
      MAX_WELCOME_REQUESTS_PER_WINDOW,
      WELCOME_WINDOW_MS
    )
  ) {
    return NextResponse.json({ error: "RATE_LIMIT_EXCEEDED" }, { status: 429 });
  }

  try {
    const userRef = services.firestore
      .collection("influnex_users")
      .doc(decodedToken.uid);
    const snap = await userRef.get();
    const existing = snap.exists ? (snap.data() as Record<string, unknown>) : {};

    // Idempotency guard: never send duplicate welcome emails to the same user
    if (existing.welcomeEmailSentAt) {
      return NextResponse.json({
        ok: true,
        alreadySent: true,
        sentAt: existing.welcomeEmailSentAt,
      });
    }

    const storedRole = String(existing.role || body.role || "ADVERTISER");
    const effectiveRole: "CREATOR" | "ADVERTISER" =
      storedRole === "CREATOR" ? "CREATOR" : "ADVERTISER";
    const displayName = String(
      body.displayName || existing.displayName || decodedToken.name || ""
    ).trim();
    const citySlug = String(body.citySlug || existing.citySlug || "");
    const primaryCategory = String(
      body.primaryCategory || existing.primaryCategory || ""
    );
    const cityName = INITIAL_CITIES.find((c) => c.slug === citySlug)?.nameTr;
    const categoryName = INITIAL_CATEGORIES.find(
      (c) => c.slugTr === primaryCategory
    )?.nameTr;
    const locale: SupportedLocale =
      body.locale === "en" || request.headers.get("x-influnex-locale") === "en"
        ? "en"
        : "tr";

    // Claim lock optimistically before SMTP call to prevent concurrent double-sends
    const now = new Date().toISOString();
    await userRef.set(
      {
        uid: decodedToken.uid,
        tenantId: "influnex",
        email,
        welcomeEmailSentAt: now,
        updatedAt: now,
      },
      { merge: true }
    );

    const result = await sendWelcomeEmailViaSmtp({
      toEmail: email,
      displayName,
      role: effectiveRole,
      locale,
      cityName,
      categoryName,
    });

    if (result.sent && result.messageId) {
      await userRef.set(
        {
          welcomeEmailMessageId: result.messageId,
          welcomeEmailSentAt: now,
        },
        { merge: true }
      );
      return NextResponse.json({
        ok: true,
        sent: true,
        messageId: result.messageId,
      });
    }

    // Clear lock on any non-sent result so future verified logins can retry.
    await userRef.set({ welcomeEmailSentAt: null }, { merge: true });

    return NextResponse.json({
      ok: true,
      sent: false,
      skipped: result.skippedReason || "UNKNOWN",
    });
  } catch (error) {
    // Clear optimistic lock if SMTP throws transiently.
    await services.firestore
      .collection("influnex_users")
      .doc(decodedToken.uid)
      .set({ welcomeEmailSentAt: null }, { merge: true })
      .catch(() => undefined);
    console.error("[WELCOME_EMAIL_SEND_FAILED]", error);
    return NextResponse.json({ ok: false, error: "SEND_FAILED" }, { status: 500 });
  }
}
