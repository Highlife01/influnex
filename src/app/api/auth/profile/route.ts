import { NextResponse } from "next/server";
import { z } from "zod";
import {
  FirebaseAdminConfigurationError,
  getInfluNexAdminServices,
} from "@/lib/firebase/admin";
import { resolveAccountRole, SUPER_ADMIN_EMAIL } from "@/lib/auth/roles";
import { buildInstagramProfileUrlFromInput } from "@/lib/social/creatorSocialLinks";
import { sendWelcomeEmailViaSmtp } from "@/lib/email/welcomeEmail";
import {
  normalizePhoneNumber,
  PHONE_VALIDATION_ERROR_TR,
} from "@/lib/contact/phone";
import { INITIAL_CATEGORIES, INITIAL_CITIES } from "@/lib/data/catalog";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";

export const runtime = "nodejs";

const profileSchema = z.object({
  role: z.enum(["ADVERTISER", "CREATOR"]),
  displayName: z.string().trim().max(100).optional(),
  socialHandle: z.string().trim().max(80).optional(),
  citySlug: z.string().trim().max(80).optional(),
  primaryCategory: z.string().trim().max(80).optional(),
  creatorMode: z
    .enum(["INFLUENCER_AND_UGC", "INFLUENCER_ONLY", "UGC_ONLY"])
    .optional(),
  phone: z.string().trim().max(32).optional().or(z.literal("")),
  birthYear: z.number().int().min(1930).max(2026).optional(),
});

function slugifyHandle(raw: string, fallbackUid: string): string {
  const trMap: Record<string, string> = {
    ç: "c",
    ğ: "g",
    ı: "i",
    ö: "o",
    ş: "s",
    ü: "u",
  };
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[çğıöşü]/g, (ch) => trMap[ch] || ch)
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (cleaned.length >= 3) return cleaned.slice(0, 40);
  return `creator-${fallbackUid.slice(0, 8).toLowerCase()}`;
}

const SUPERADMIN_EMAIL = (
  process.env.SUPERADMIN_EMAIL || SUPER_ADMIN_EMAIL
).trim().toLowerCase();

function dashboardPath(locale: string, role: string): string {
  if (role === "ADMIN") return `/${locale}/yonetim`;
  if (role === "CREATOR") return `/${locale}/yayinci/panel`;
  return `/${locale}/reklamveren/panel`;
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  const parsedBody = profileSchema.safeParse(await request.json().catch(() => null));

  if (!idToken || !parsedBody.success) {
    return NextResponse.json(
      { error: "Geçerli Google oturumu ve hesap türü gerekli." },
      { status: 400 },
    );
  }

  let services: ReturnType<typeof getInfluNexAdminServices>;
  try {
    services = getInfluNexAdminServices();
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        {
          error:
            "Google girişi için sunucu Firebase Admin kimlik bilgileri yapılandırılmamış.",
        },
        { status: 503 },
      );
    }
    console.error("[AUTH_ADMIN_INIT_FAILED]", error);
    return NextResponse.json(
      { error: "Kimlik doğrulama servisi şu anda kullanılamıyor." },
      { status: 500 },
    );
  }

  let decodedToken;
  try {
    decodedToken = await services.auth.verifyIdToken(idToken, true);
  } catch {
    return NextResponse.json(
      { error: "Google oturumunuz doğrulanamadı. Lütfen yeniden giriş yapın." },
      { status: 401 },
    );
  }

  const email = decodedToken.email?.trim().toLowerCase();
  if (!email) {
    return NextResponse.json(
      { error: "Hesabınızda bir e-posta adresi bulunamadı." },
      { status: 403 },
    );
  }

  const rawPhone = parsedBody.data.phone?.trim() || "";
  const normalizedPhone = rawPhone ? normalizePhoneNumber(rawPhone) : null;
  if (rawPhone && !normalizedPhone) {
    return NextResponse.json(
      { error: PHONE_VALIDATION_ERROR_TR },
      { status: 400 },
    );
  }

  try {
    const userRef = services.firestore
      .collection("influnex_users")
      .doc(decodedToken.uid);
    const userSnapshot = await userRef.get();
    const storedRole = userSnapshot.get("role");
    const role = resolveAccountRole({
      email,
      superAdminEmail: SUPERADMIN_EMAIL,
      storedRole,
      requestedRole: parsedBody.data.role,
    });
    if (role === "ADMIN" && decodedToken.email_verified !== true) {
      return NextResponse.json(
        {
          error:
            "Yönetici yetkisi yalnızca e-posta adresi doğrulanmış hesaplara tanımlanır.",
        },
        { status: 403 },
      );
    }
    const isSuperAdmin = role === "ADMIN";
    const now = new Date().toISOString();
    const existingUser = await services.auth.getUser(decodedToken.uid);

    await services.auth.setCustomUserClaims(decodedToken.uid, {
      ...existingUser.customClaims,
      role,
      admin: isSuperAdmin,
    });

    const isNewUser = !userSnapshot.exists;
    const alreadyWelcomed = Boolean(userSnapshot.get("welcomeEmailSentAt"));
    const storedDisplayName = String(
      userSnapshot.get("displayName") || ""
    ).trim();
    const displayName = (
      parsedBody.data.displayName ||
      storedDisplayName ||
      decodedToken.name ||
      ""
    ).trim();
    const citySlug = parsedBody.data.citySlug || "";
    const primaryCategory = parsedBody.data.primaryCategory || "";
    const creatorMode =
      role === "CREATOR" ? parsedBody.data.creatorMode || null : null;

    await userRef.set(
      {
        uid: decodedToken.uid,
        tenantId: "influnex",
        role,
        email,
        displayName,
        photoURL: decodedToken.picture || "",
        ...(parsedBody.data.socialHandle
          ? { socialHandle: parsedBody.data.socialHandle }
          : {}),
        ...(citySlug ? { citySlug } : {}),
        ...(primaryCategory ? { primaryCategory } : {}),
        ...(creatorMode ? { creatorMode } : {}),
        ...(normalizedPhone ? { phone: normalizedPhone } : {}),
        ...(typeof parsedBody.data.birthYear === "number"
          ? { birthYear: parsedBody.data.birthYear }
          : {}),
        ...(isNewUser ? { createdAt: now } : {}),
        ...(isNewUser && !isSuperAdmin && !alreadyWelcomed
          ? { welcomeEmailSentAt: now }
          : {}),
        updatedAt: now,
      },
      { merge: true },
    );

    if (role === "CREATOR") {
      const profileRef = services.firestore
        .collection("influnex_publicCreatorProfiles")
        .doc(decodedToken.uid);
      const profileSnap = await profileRef.get();
      if (!profileSnap.exists) {
        const cityObj = INITIAL_CITIES.find((c) => c.slug === citySlug);
        const catObj = INITIAL_CATEGORIES.find(
          (c) => c.slugTr === primaryCategory
        );
        const cityNameTr = cityObj?.nameTr || "İstanbul";
        const catNameTr = catObj?.nameTr || "İçerik";
        const username = slugifyHandle(
          parsedBody.data.socialHandle || displayName || email.split("@")[0] || "",
          decodedToken.uid
        );
        const primaryPlatform =
          creatorMode === "UGC_ONLY" ? "UGC" : "INSTAGRAM";
        const socialProfileUrl = buildInstagramProfileUrlFromInput(
          parsedBody.data.socialHandle
        );
        await profileRef.set({
          id: decodedToken.uid,
          tenantId: INFLUNEX_TENANT_ID,
          username,
          displayName: displayName || username,
          citySlug: cityObj?.slug || "istanbul",
          cityNameTr,
          categorySlugs: [catObj?.slugTr || "guzellik"],
          platforms:
            creatorMode === "INFLUENCER_AND_UGC"
              ? ["INSTAGRAM", "UGC"]
              : [primaryPlatform],
          primaryPlatform,
          totalFollowers: 0,
          averageEngagementRate: 0,
          startingPriceMinorUnits: 0,
          averageDeliveryDays: 0,
          averageRating: null,
          metricVerificationSource: "USER_DECLARED",
          headlineTr: `${cityNameTr} ${catNameTr} İçerik Üreticisi`,
          bioTr: `${displayName || username} — ${cityNameTr} merkezli içerik üreticisi.`,
          ...(socialProfileUrl ? { socialProfileUrl } : {}),
          offersUgc: creatorMode !== "INFLUENCER_ONLY",
          verificationBadges: {
            emailVerified: decodedToken.email_verified === true,
            phoneVerified: false,
            identityVerified: false,
            socialVerified: false,
          },
          status: "APPROVED",
          qualityScore: 50,
          updatedAt: now,
        });
      }
    }

    if (normalizedPhone && !isSuperAdmin) {
      if (role === "CREATOR") {
        await services.firestore
          .collection("influnex_privateCreatorProfiles")
          .doc(decodedToken.uid)
          .set(
            {
              creatorId: decodedToken.uid,
              tenantId: INFLUNEX_TENANT_ID,
              phone: normalizedPhone,
              privateEmail: email,
              updatedAt: now,
            },
            { merge: true },
          );
      } else if (role === "ADVERTISER") {
        await services.firestore
          .collection("influnex_advertiserProfiles")
          .doc(decodedToken.uid)
          .set(
            {
              advertiserId: decodedToken.uid,
              tenantId: INFLUNEX_TENANT_ID,
              phone: normalizedPhone,
              privateEmail: email,
              ...(displayName
                ? { brandName: displayName, companyName: displayName }
                : {}),
              updatedAt: now,
            },
            { merge: true },
          );
      }
    }

    const locale =
      request.headers.get("x-influnex-locale") === "en" ? "en" : "tr";

    if (isNewUser && !isSuperAdmin && !alreadyWelcomed) {
      try {
        const welcomeRes = await sendWelcomeEmailViaSmtp({
          toEmail: email,
          displayName,
          role: role === "CREATOR" ? "CREATOR" : "ADVERTISER",
          locale,
        });
        if (welcomeRes.sent && welcomeRes.messageId) {
          await userRef.set(
            { welcomeEmailMessageId: welcomeRes.messageId },
            { merge: true },
          );
        } else if (welcomeRes.skippedReason === "SMTP_NOT_CONFIGURED") {
          await userRef.set({ welcomeEmailSentAt: null }, { merge: true });
        }
      } catch (mailError) {
        console.error("[GOOGLE_SIGNUP_WELCOME_MAIL_FAILED]", mailError);
      }
    }

    return NextResponse.json({
      role,
      dashboardPath: dashboardPath(locale, role),
    });
  } catch (error) {
    console.error("[AUTH_PROFILE_SYNC_FAILED]", error);
    return NextResponse.json(
      { error: "Hesap rolünüz kaydedilemedi. Lütfen tekrar deneyin." },
      { status: 500 },
    );
  }
}
