import { NextResponse } from "next/server";
import { z } from "zod";
import { buildInitialsAvatarDataUri } from "@/lib/avatar";
import {
  normalizePhoneNumber,
  PHONE_VALIDATION_ERROR_TR,
} from "@/lib/contact/phone";
import { INITIAL_CATEGORIES, INITIAL_CITIES } from "@/lib/data/catalog";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { marketplaceStore } from "@/lib/data/marketplaceStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import {
  enforcePublicProfileDataIsolation,
  INFLUNEX_TENANT_ID,
} from "@/lib/firebase/isolation";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
} from "@/lib/security/apiGuard";
import { computeCreatorQualityScore } from "@/lib/seo/qualityGate";
import { resolveDiscoverySlug } from "@/lib/seo/routeRegistry";
import { resolveDigitalCardThemeKey } from "@/lib/kart/cardThemes";
import {
  MAX_CUSTOM_LINKS,
  normalizeCreatorSocialLinks,
  normalizeCustomLinks,
  sanitizeSocialUrl,
} from "@/lib/social/creatorSocialLinks";
import {
  MAX_PORTFOLIO_ITEMS,
  normalizePortfolioItems,
} from "@/lib/social/portfolioUtils";

export const runtime = "nodejs";

const PortfolioItemInputSchema = z.object({
  id: z.string().trim().max(64).optional(),
  title: z.string().trim().min(2).max(100),
  platform: z.enum(["INSTAGRAM", "TIKTOK", "YOUTUBE", "UGC"]),
  format: z.enum(["VIDEO", "IMAGE", "SHORT", "REEL"]).default("REEL"),
  contentUrl: z.string().trim().min(8).max(2000),
  thumbnailUrl: z.string().trim().max(16_000).optional().or(z.literal("")),
  brandCategorySlug: z.string().trim().max(80).optional(),
  durationSeconds: z.number().int().min(1).max(3600).optional(),
});

const CustomLinkInputSchema = z.object({
  id: z.string().trim().max(64).optional(),
  label: z.string().trim().min(1).max(60),
  url: z.string().trim().min(8).max(500),
});

const OwnCreatorProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(100),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9-]{3,60}$/,
      "Kullanıcı adı en az 3 karakter olmalı ve yalnızca küçük harf, rakam veya tire (-) içermelidir."
    ),
  citySlug: z.string().regex(/^[a-z0-9-]+$/),
  cityNameTr: z.string().trim().min(2).max(60),
  categorySlug: z.string().regex(/^[a-z0-9-]+$/),
  platform: z.enum(["INSTAGRAM", "TIKTOK", "YOUTUBE", "UGC"]),
  followers: z.number().int().min(0).max(100_000_000),
  averageViews: z.number().int().min(0).max(100_000_000).optional(),
  socialUrl: z.string().trim().max(400).optional().or(z.literal("")),
  tiktokUrl: z.string().trim().max(400).optional().or(z.literal("")),
  youtubeUrl: z.string().trim().max(400).optional().or(z.literal("")),
  xUrl: z.string().trim().max(400).optional().or(z.literal("")),
  linkedinUrl: z.string().trim().max(400).optional().or(z.literal("")),
  websiteUrl: z.string().trim().max(400).optional().or(z.literal("")),
  customLinks: z.array(CustomLinkInputSchema).max(MAX_CUSTOM_LINKS).optional(),
  cardTheme: z.enum(["slate", "emerald", "royal", "amber", "light"]).optional(),
  phone: z.string().trim().max(32).optional().or(z.literal("")),
  bio: z.string().trim().max(600).optional().or(z.literal("")),
  avatarUrl: z.string().trim().max(200_000).optional().or(z.literal("")),
  portfolio: z.array(PortfolioItemInputSchema).max(MAX_PORTFOLIO_ITEMS).optional(),
});

const ALLOWED_AVATAR_HOSTS = new Set([
  "lh3.googleusercontent.com",
  "firebasestorage.googleapis.com",
  "storage.googleapis.com",
  "images.unsplash.com",
  "i.ytimg.com",
  "img.youtube.com",
]);

function isSafeAvatarUrl(raw: string): boolean {
  if (!raw) return false;
  if (raw.startsWith("/creators/")) return true;
  if (raw.startsWith("https://")) {
    try {
      const host = new URL(raw).hostname.toLowerCase();
      return (
        ALLOWED_AVATAR_HOSTS.has(host) || host.endsWith(".googleusercontent.com")
      );
    } catch {
      return false;
    }
  }
  if (/^data:image\/(jpeg|png|webp);/i.test(raw) && raw.length <= 200_000) {
    return true;
  }
  return false;
}

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/creators/me",
    action: "UPSERT_OWN_CREATOR_PROFILE",
    allowedRoles: ["CREATOR", "ADMIN"],
    maxRequestsPerMinute: 15,
  });

  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  try {
    const rawBody = await req.json().catch(() => null);
    const parsed = OwnCreatorProfileSchema.safeParse(rawBody);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const fieldLabel = issue?.path?.length ? `${issue.path.join(".")}: ` : "";
      return NextResponse.json(
        {
          error: issue?.message
            ? `${fieldLabel}${issue.message}`
            : "Lütfen profil bilgilerinizi kontrol edin.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const rawPhone = input.phone?.trim() || "";
    const normalizedPhone = rawPhone ? normalizePhoneNumber(rawPhone) : null;
    if (rawPhone && !normalizedPhone) {
      return NextResponse.json(
        { error: PHONE_VALIDATION_ERROR_TR },
        { status: 400 }
      );
    }
    const cleanUsername = input.username;

    // 1. Prevent collision with reserved platform / country / city / category SEO slugs
    const staticSlugTarget = resolveDiscoverySlug(cleanUsername, "tr");
    if (
      staticSlugTarget.kind === "PLATFORM" ||
      staticSlugTarget.kind === "COUNTRY" ||
      staticSlugTarget.kind === "CITY" ||
      staticSlugTarget.kind === "CATEGORY"
    ) {
      return NextResponse.json(
        {
          error: `"${cleanUsername}" sistem kategori veya şehir adresi olduğu için kullanıcı adı olarak seçilemez.`,
        },
        { status: 409 }
      );
    }

    // 2. Prevent hijacking curated verified profiles (unless SuperAdmin)
    const staticCreator = marketplaceStore.resolveCreatorByUsername(cleanUsername);
    if (
      staticCreator.type === "FOUND" &&
      !staticCreator.profile.id.startsWith("cr_gen_") &&
      staticCreator.profile.id !== guard.actorUid &&
      guard.actorRole !== "ADMIN"
    ) {
      return NextResponse.json(
        {
          error: `@${cleanUsername} kullanıcı adı doğrulanmış bir içerik üreticisine aittir.`,
        },
        { status: 409 }
      );
    }

    const services = getInfluNexAdminServices();
    const db = services.firestore;
    const profilesCol = db.collection("influnex_publicCreatorProfiles");

    // 3. Enforce Firestore username uniqueness across other UIDs
    const existingWithUsername = await profilesCol
      .where("username", "==", cleanUsername)
      .get();
    const takenByOther = existingWithUsername.docs.some(
      (d) => d.id !== guard.actorUid
    );
    if (takenByOther) {
      return NextResponse.json(
        {
          error: `@${cleanUsername} kullanıcı adı başka bir üretici tarafından kullanılıyor. Lütfen farklı bir kullanıcı adı seçin.`,
        },
        { status: 409 }
      );
    }

    // 4. Load current profile & auth user to preserve previousUsernames, badges, and Google photo
    const ownRef = profilesCol.doc(guard.actorUid);
    const [ownSnap, authUser] = await Promise.all([
      ownRef.get(),
      Promise.resolve(services.auth.getUser?.(guard.actorUid)).catch(() => null),
    ]);
    const existingData = ownSnap.exists
      ? (ownSnap.data() as Record<string, unknown>)
      : {};
    const oldUsername =
      typeof existingData.username === "string"
        ? existingData.username.trim().toLowerCase()
        : "";
    const prevUsernames = new Set<string>(
      Array.isArray(existingData.previousUsernames)
        ? existingData.previousUsernames.map((u) => String(u).toLowerCase())
        : []
    );
    if (oldUsername && oldUsername !== cleanUsername) {
      prevUsernames.add(oldUsername);
    }
    prevUsernames.delete(cleanUsername);

    // Resolve clean avatar (uploaded -> existing safe -> Google photo -> monogram SVG)
    const incomingAvatar = input.avatarUrl?.trim() || "";
    let resolvedAvatar = "";
    if (
      incomingAvatar &&
      !incomingAvatar.startsWith("/creator-avatar/") &&
      isSafeAvatarUrl(incomingAvatar)
    ) {
      resolvedAvatar = incomingAvatar;
    } else if (
      typeof existingData.avatarUrl === "string" &&
      isSafeAvatarUrl(existingData.avatarUrl) &&
      !existingData.avatarUrl.includes("photo-1534528741775-53994a69daeb")
    ) {
      resolvedAvatar = existingData.avatarUrl;
    } else if (authUser?.photoURL && authUser.photoURL.startsWith("https://")) {
      resolvedAvatar = authUser.photoURL;
    } else {
      resolvedAvatar = buildInitialsAvatarDataUri(input.displayName);
    }

    const cityObj = INITIAL_CITIES.find((c) => c.slug === input.citySlug);
    const catObj = INITIAL_CATEGORIES.find(
      (c) => c.slugTr === input.categorySlug
    );
    const cityNameTr = cityObj?.nameTr || input.cityNameTr;
    const catLabelTr = catObj?.nameTr || "Dijital İçerik";
    const cleanSocialUrl = sanitizeSocialUrl(input.socialUrl) || "";
    const baseSocialLinks: Record<string, unknown> =
      existingData.socialLinks && typeof existingData.socialLinks === "object"
        ? { ...(existingData.socialLinks as Record<string, unknown>) }
        : {};
    const channelUpdates: Array<[string, string | undefined]> = [
      ["TIKTOK", input.tiktokUrl],
      ["YOUTUBE", input.youtubeUrl],
      ["X", input.xUrl],
      ["LINKEDIN", input.linkedinUrl],
      ["WEBSITE", input.websiteUrl],
    ];
    for (const [channel, rawVal] of channelUpdates) {
      if (rawVal === undefined) continue;
      const cleanChannelUrl = sanitizeSocialUrl(rawVal);
      if (cleanChannelUrl) baseSocialLinks[channel] = cleanChannelUrl;
      else delete baseSocialLinks[channel];
    }
    const mergedSocialLinks = normalizeCreatorSocialLinks(
      baseSocialLinks,
      cleanSocialUrl || undefined,
      input.platform
    );
    const resolvedCustomLinks =
      input.customLinks !== undefined
        ? normalizeCustomLinks(input.customLinks)
        : normalizeCustomLinks(existingData.customLinks);
    const resolvedCardTheme = resolveDigitalCardThemeKey(
      input.cardTheme ?? existingData.cardTheme
    );
    const mergedPlatforms = Array.from(
      new Set([
        ...(input.platform === "UGC" ? ["UGC", "INSTAGRAM"] : [input.platform]),
        ...(mergedSocialLinks?.INSTAGRAM ? ["INSTAGRAM"] : []),
        ...(mergedSocialLinks?.TIKTOK ? ["TIKTOK"] : []),
        ...(mergedSocialLinks?.YOUTUBE ? ["YOUTUBE"] : []),
        ...(existingData.offersUgc ? ["UGC"] : []),
      ])
    );

    const now = new Date().toISOString();
    const servicesCol = services.firestore.collection("influnex_services");
    let ownedServiceDocs: Array<{
      id: string;
      data: () => Record<string, unknown> | undefined;
    }> = [];
    let hasOwnedServicesSnapshot = false;
    let cheapestActiveServicePrice = 0;
    try {
      const ownedServicesSnap = await servicesCol
        .where("creatorId", "==", guard.actorUid)
        .get();
      if (Array.isArray(ownedServicesSnap?.docs)) {
        hasOwnedServicesSnapshot = true;
        ownedServiceDocs = ownedServicesSnap.docs as typeof ownedServiceDocs;
        for (const svcDoc of ownedServiceDocs) {
          const svcData = svcDoc.data();
          const isActive = svcData?.isActive !== false;
          const svcPrice =
            typeof svcData?.priceMinorUnits === "number"
              ? svcData.priceMinorUnits
              : 0;
          if (isActive && svcPrice > 0) {
            cheapestActiveServicePrice =
              cheapestActiveServicePrice === 0
                ? svcPrice
                : Math.min(cheapestActiveServicePrice, svcPrice);
          }
        }
      }
    } catch {
      // Keep profile saves resilient if services collection query fails or is unmocked.
    }

    const primaryCategorySlug = catObj?.slugTr || input.categorySlug;
    const existingCategories = Array.isArray(existingData.categorySlugs)
      ? existingData.categorySlugs.map((slug) => String(slug).trim()).filter(Boolean)
      : [];
    const mergedCategorySlugs = existingData.isInfluencerLeader
      ? Array.from(new Set([primaryCategorySlug, ...existingCategories]))
      : [primaryCategorySlug];
    const resolvedPortfolio =
      input.portfolio !== undefined
        ? normalizePortfolioItems(input.portfolio, primaryCategorySlug)
        : normalizePortfolioItems(existingData.portfolio, primaryCategorySlug);
    const customHeadlineTr =
      existingData.isInfluencerLeader &&
      typeof existingData.headlineTr === "string" &&
      existingData.headlineTr.trim()
        ? existingData.headlineTr
        : `${cityNameTr} ${catLabelTr} İçerik Üreticisi`;
    const customHeadlineEn =
      existingData.isInfluencerLeader &&
      typeof existingData.headlineEn === "string" &&
      existingData.headlineEn.trim()
        ? existingData.headlineEn
        : `${cityNameTr} ${input.platform} Content Creator`;

    const recordToSave: Record<string, unknown> = {
      id: guard.actorUid,
      tenantId: INFLUNEX_TENANT_ID,
      username: cleanUsername,
      previousUsernames: Array.from(prevUsernames),
      displayName: input.displayName,
      avatarUrl: resolvedAvatar,
      citySlug: cityObj?.slug || input.citySlug,
      cityNameTr,
      categorySlugs: mergedCategorySlugs,
      platforms: mergedPlatforms,
      primaryPlatform: input.platform,
      totalFollowers: input.followers,
      averageViews:
        input.averageViews !== undefined
          ? input.averageViews
          : typeof existingData.averageViews === "number"
            ? existingData.averageViews
            : 0,
      // Unknown until measured; never a made-up rate.
      averageEngagementRate:
        typeof existingData.averageEngagementRate === "number"
          ? existingData.averageEngagementRate
          : 0,
      startingPriceMinorUnits: hasOwnedServicesSnapshot
        ? cheapestActiveServicePrice
        : typeof existingData.startingPriceMinorUnits === "number"
          ? existingData.startingPriceMinorUnits
          : 0,
      headlineTr: customHeadlineTr,
      headlineEn: customHeadlineEn,
      bioTr:
        input.bio ||
        `${input.displayName} (@${cleanUsername}) — ${cityNameTr} merkezli ${catLabelTr.toLowerCase()} içerik üreticisi.`,
      ...(cleanSocialUrl ? { socialProfileUrl: cleanSocialUrl } : {}),
      ...(mergedSocialLinks ? { socialLinks: mergedSocialLinks } : {}),
      ...(resolvedCustomLinks.length > 0 ||
      (input.customLinks !== undefined &&
        Array.isArray(existingData.customLinks))
        ? { customLinks: resolvedCustomLinks }
        : {}),
      ...(resolvedCardTheme ? { cardTheme: resolvedCardTheme } : {}),
      portfolio: resolvedPortfolio,
      offersUgc:
        input.platform === "UGC" || Boolean(existingData.offersUgc),
      metricVerificationSource: (() => {
        const storedSource = existingData.metricVerificationSource;
        const storedFollowers = Number(existingData.totalFollowers ?? 0);
        const storedAvgViews = Number(existingData.averageViews ?? 0);
        const isVerifiedSource =
          storedSource === "API_VERIFIED" || storedSource === "ADMIN_VERIFIED";
        // Editing declared metrics away from verified figures downgrades self-declared metrics.
        if (
          isVerifiedSource &&
          input.followers === storedFollowers &&
          (input.averageViews === undefined ||
            input.averageViews === storedAvgViews)
        ) {
          return storedSource;
        }
        return "USER_DECLARED";
      })(),
      // Badges state what was actually checked. Typing a profile link verifies nothing.
      verificationBadges:
        existingData.verificationBadges &&
        typeof existingData.verificationBadges === "object"
          ? {
              ...(existingData.verificationBadges as Record<string, unknown>),
              emailVerified:
                (existingData.verificationBadges as Record<string, unknown>)
                  .emailVerified === true || guard.emailVerified,
            }
          : {
              emailVerified: guard.emailVerified,
              phoneVerified: false,
              identityVerified: false,
              socialVerified: false,
            },
      status:
        existingData.status === "SUSPENDED"
          ? "SUSPENDED"
          : existingData.status === "PENDING_REVIEW" && guard.actorRole !== "ADMIN"
            ? "PENDING_REVIEW"
            : "APPROVED",
      qualityScore: computeCreatorQualityScore({
        displayName: input.displayName,
        username: cleanUsername,
        citySlug: cityObj?.slug || input.citySlug,
        categorySlugs: mergedCategorySlugs,
        bioTr: input.bio,
        headlineTr: customHeadlineTr,
        hasSocialLink:
          Boolean(cleanSocialUrl) ||
          Boolean(
            mergedSocialLinks &&
              Object.values(mergedSocialLinks).some((u) => Boolean(u))
          ) ||
          resolvedCustomLinks.length > 0,
        totalFollowers: input.followers,
        startingPriceMinorUnits: hasOwnedServicesSnapshot
          ? cheapestActiveServicePrice
          : typeof existingData.startingPriceMinorUnits === "number"
            ? existingData.startingPriceMinorUnits
            : 0,
        isInfluencerLeader: Boolean(existingData.isInfluencerLeader),
        offersUgc:
          input.platform === "UGC" || Boolean(existingData.offersUgc),
        verifiedCount: Object.values(
          existingData.verificationBadges &&
            typeof existingData.verificationBadges === "object"
            ? {
                ...(existingData.verificationBadges as Record<string, unknown>),
                emailVerified:
                  (existingData.verificationBadges as Record<string, unknown>)
                    .emailVerified === true || guard.emailVerified,
              }
            : { emailVerified: guard.emailVerified }
        ).filter(Boolean).length,
        portfolioCount: resolvedPortfolio.length,
      }),
      updatedAt: now,
    };

    const resolvedCitySlug = cityObj?.slug || input.citySlug;
    enforcePublicProfileDataIsolation(recordToSave);
    await ownRef.set(recordToSave, { merge: true });
    const userSyncPayload: Record<string, unknown> = {
      uid: guard.actorUid,
      tenantId: INFLUNEX_TENANT_ID,
      displayName: input.displayName,
      ...(resolvedCitySlug ? { citySlug: resolvedCitySlug } : {}),
      ...(primaryCategorySlug ? { primaryCategory: primaryCategorySlug } : {}),
      ...(normalizedPhone ? { phone: normalizedPhone } : {}),
      updatedAt: now,
    };
    const userSyncWrites: Array<Promise<unknown>> = [
      db
        .collection("influnex_users")
        .doc(guard.actorUid)
        .set(userSyncPayload, { merge: true }),
    ];
    if (normalizedPhone) {
      const userEmail = authUser?.email?.trim().toLowerCase() || "";
      userSyncWrites.push(
        db
          .collection("influnex_privateCreatorProfiles")
          .doc(guard.actorUid)
          .set(
            {
              creatorId: guard.actorUid,
              tenantId: INFLUNEX_TENANT_ID,
              phone: normalizedPhone,
              ...(userEmail ? { privateEmail: userEmail } : {}),
              updatedAt: now,
            },
            { merge: true }
          )
      );
    }
    await Promise.all(userSyncWrites);
    for (const svcDoc of ownedServiceDocs) {
      const svcData = svcDoc.data();
      if (svcDoc.id && svcData?.creatorUsername !== cleanUsername) {
        await servicesCol
          .doc(svcDoc.id)
          .set(
            { creatorUsername: cleanUsername, updatedAt: now },
            { merge: true }
          )
          .catch(() => null);
      }
    }
    invalidateLiveStoreCache();

    await recordApiMutationAudit({
      endpoint: "/api/v1/creators/me",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "UPSERT_OWN_CREATOR_PROFILE",
      metadata: {
        username: cleanUsername,
        platform: input.platform,
        citySlug: input.citySlug,
      },
    });

    return NextResponse.json({
      ok: true,
      profile: recordToSave,
      ...(normalizedPhone ? { privatePhone: normalizedPhone } : {}),
    });
  } catch (error) {
    console.error("[CREATORS_ME_POST_FAILED]", error);
    return NextResponse.json(
      { error: "Profil kaydedilemedi. Lütfen tekrar deneyin." },
      { status: 500 }
    );
  }
}
