import { NextResponse } from "next/server";
import { z } from "zod";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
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
import {
  allowClientRequest,
  createRateLimiter,
  getClientRateKeys,
} from "@/lib/security/rateLimit";
import { resolveDiscoverySlug } from "@/lib/seo/routeRegistry";

export const runtime = "nodejs";

const authProfileLimiter = createRateLimiter();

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
  birthYear: z
    .number()
    .int()
    .min(1930)
    .refine((year) => year <= new Date().getFullYear())
    .optional(),
  attribution: z
    .object({
      utmSource: z.string().trim().min(1).max(120).optional(),
      utmMedium: z.string().trim().min(1).max(120).optional(),
      utmCampaign: z.string().trim().min(1).max(120).optional(),
      utmContent: z.string().trim().min(1).max(120).optional(),
      utmTerm: z.string().trim().min(1).max(120).optional(),
      landingPath: z.string().trim().max(300).optional(),
      referrerHost: z.string().trim().max(180).optional(),
      capturedAt: z.string().trim().max(64).optional(),
    })
    .optional(),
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

type AdminFirestore = ReturnType<typeof getInfluNexAdminServices>["firestore"];

/**
 * A starter profile must never take over an address that already belongs to a
 * city/category page or to another creator. When the wanted handle is not
 * provably free, the account's own id is appended.
 */
async function resolveStarterUsername(
  db: AdminFirestore,
  wanted: string,
  uid: string
): Promise<string> {
  const unique = `${wanted.slice(0, 32)}-${uid.slice(0, 6).toLowerCase()}`;
  const reserved = resolveDiscoverySlug(wanted, "tr");
  if (
    reserved.kind === "PLATFORM" ||
    reserved.kind === "COUNTRY" ||
    reserved.kind === "CITY" ||
    reserved.kind === "CATEGORY" ||
    (reserved.kind === "CREATOR_PROFILE" &&
      !reserved.profile.id.startsWith("cr_gen_"))
  ) {
    return unique;
  }
  try {
    const taken = await db
      .collection("influnex_publicCreatorProfiles")
      .where("username", "==", wanted)
      .get();
    return taken.docs.some((d) => d.id !== uid) ? unique : wanted;
  } catch {
    return unique;
  }
}

const WELCOME_ELIGIBLE_ACCOUNT_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const SUPERADMIN_EMAIL = (
  process.env.SUPERADMIN_EMAIL || SUPER_ADMIN_EMAIL
).trim().toLowerCase();

function dashboardPath(locale: string, role: string): string {
  if (role === "ADMIN") return `/${locale}/yonetim`;
  if (role === "CREATOR") return `/${locale}/yayinci/panel`;
  return `/${locale}/reklamveren/panel`;
}

export async function POST(request: Request) {
  const rateKeys = getClientRateKeys(request);
  if (!allowClientRequest(authProfileLimiter, "auth-profile", rateKeys, 20, 60_000)) {
    return NextResponse.json(
      { error: "Çok fazla oturum senkronizasyonu isteği. Lütfen bir dakika bekleyin." },
      { status: 429 }
    );
  }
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
    // Welcome mail goes only to an address its owner has verified. Email/password
    // accounts verify later, so they are welcomed on the first sync after that,
    // as long as the account is still recent.
    const accountCreatedAt = Date.parse(
      existingUser.metadata?.creationTime || ""
    );
    const isRecentAccount = Number.isFinite(accountCreatedAt)
      ? Date.now() - accountCreatedAt <= WELCOME_ELIGIBLE_ACCOUNT_AGE_MS
      : isNewUser;
    const shouldSendWelcome =
      !isSuperAdmin &&
      !alreadyWelcomed &&
      decodedToken.email_verified === true &&
      isRecentAccount;
    const displayName = (
      parsedBody.data.displayName ||
      storedDisplayName ||
      decodedToken.name ||
      ""
    ).trim();
    const citySlug =
      parsedBody.data.citySlug || String(userSnapshot.get("citySlug") || "");
    const primaryCategory =
      parsedBody.data.primaryCategory ||
      String(userSnapshot.get("primaryCategory") || "");
    const creatorMode =
      role === "CREATOR" ? parsedBody.data.creatorMode || null : null;

    const existingAttribution = userSnapshot.get("attribution");
    const rawAttr = parsedBody.data.attribution;
    const cleanSlugAttr = (val?: string) =>
      val
        ? val
            .replace(/[\u0000-\u001f\u007f]/g, "")
            .trim()
            .replace(/\s+/g, "-")
            .toLowerCase()
            .slice(0, 120)
        : "";
    const hasAttrSignal = Boolean(
      rawAttr &&
        (rawAttr.utmSource ||
          rawAttr.utmMedium ||
          rawAttr.utmCampaign ||
          rawAttr.utmContent ||
          rawAttr.utmTerm ||
          rawAttr.referrerHost)
    );
    const normalizedAttribution =
      !existingAttribution && hasAttrSignal && rawAttr
        ? {
            ...(cleanSlugAttr(rawAttr.utmSource)
              ? { utmSource: cleanSlugAttr(rawAttr.utmSource) }
              : {}),
            ...(cleanSlugAttr(rawAttr.utmMedium)
              ? { utmMedium: cleanSlugAttr(rawAttr.utmMedium) }
              : {}),
            ...(cleanSlugAttr(rawAttr.utmCampaign)
              ? { utmCampaign: cleanSlugAttr(rawAttr.utmCampaign) }
              : {}),
            ...(cleanSlugAttr(rawAttr.utmContent)
              ? { utmContent: cleanSlugAttr(rawAttr.utmContent) }
              : {}),
            ...(cleanSlugAttr(rawAttr.utmTerm)
              ? { utmTerm: cleanSlugAttr(rawAttr.utmTerm) }
              : {}),
            ...(rawAttr.landingPath
              ? { landingPath: rawAttr.landingPath.trim().slice(0, 300) }
              : {}),
            ...(rawAttr.referrerHost
              ? {
                  referrerHost: rawAttr.referrerHost
                    .trim()
                    .toLowerCase()
                    .replace(/^www\./, "")
                    .slice(0, 180),
                }
              : {}),
            capturedAt:
              rawAttr.capturedAt && Number.isFinite(Date.parse(rawAttr.capturedAt))
                ? new Date(Date.parse(rawAttr.capturedAt)).toISOString()
                : now,
          }
        : null;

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
        ...(normalizedAttribution ? { attribution: normalizedAttribution } : {}),
        ...(isNewUser ? { createdAt: now } : {}),
        ...(shouldSendWelcome ? { welcomeEmailSentAt: now } : {}),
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
        // City and category are only known when the person chose them at signup.
        // Without them the profile stays a draft until its owner completes it.
        const hasPlacement = Boolean(cityObj && catObj);
        const username = await resolveStarterUsername(
          services.firestore,
          slugifyHandle(
            parsedBody.data.socialHandle ||
              displayName ||
              email.split("@")[0] ||
              "",
            decodedToken.uid
          ),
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
          citySlug: cityObj?.slug ?? "",
          cityNameTr: cityObj?.nameTr ?? "",
          categorySlugs: catObj ? [catObj.slugTr] : [],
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
          headlineTr:
            cityObj && catObj
              ? `${cityObj.nameTr} ${catObj.nameTr} İçerik Üreticisi`
              : "İçerik Üreticisi",
          bioTr: cityObj
            ? `${displayName || username} — ${cityObj.nameTr} merkezli içerik üreticisi.`
            : "",
          ...(socialProfileUrl ? { socialProfileUrl } : {}),
          ...(decodedToken.picture &&
          decodedToken.picture.startsWith("https://")
            ? { avatarUrl: decodedToken.picture }
            : {}),
          offersUgc: creatorMode !== "INFLUENCER_ONLY",
          verificationBadges: {
            emailVerified: decodedToken.email_verified === true,
            phoneVerified: false,
            identityVerified: false,
            socialVerified: false,
          },
          status: hasPlacement ? "APPROVED" : "DRAFT",
          qualityScore: 50,
          updatedAt: now,
        });
        invalidateLiveStoreCache("influnex_publicCreatorProfiles");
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

    if (shouldSendWelcome) {
      const cityName = INITIAL_CITIES.find((c) => c.slug === citySlug)?.nameTr;
      const categoryName = INITIAL_CATEGORIES.find(
        (c) => c.slugTr === primaryCategory
      )?.nameTr;
      try {
        const welcomeRes = await sendWelcomeEmailViaSmtp({
          toEmail: email,
          displayName,
          role: role === "CREATOR" ? "CREATOR" : "ADVERTISER",
          locale,
          cityName,
          categoryName,
        });
        if (welcomeRes.sent && welcomeRes.messageId) {
          await userRef.set(
            { welcomeEmailMessageId: welcomeRes.messageId },
            { merge: true },
          );
        } else {
          // Clear lock on any non-sent outcome so future verified syncs can retry.
          await userRef.set({ welcomeEmailSentAt: null }, { merge: true });
        }
      } catch (mailError) {
        await userRef
          .set({ welcomeEmailSentAt: null }, { merge: true })
          .catch(() => undefined);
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
