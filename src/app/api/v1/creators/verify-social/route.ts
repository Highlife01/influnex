import { NextResponse } from "next/server";
import { z } from "zod";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID, withTenantIsolation } from "@/lib/firebase/isolation";
import {
  recordApiMutationAudit,
  verifyApiMutationRequest,
  verifyApiTokenRequest,
} from "@/lib/security/apiGuard";
import {
  generateSocialVerificationCode,
  verifyPublicSocialProfile,
  type VerifiableSocialPlatform,
} from "@/lib/social/verifySocialAccount";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PlatformEnum = z.enum(["INSTAGRAM", "TIKTOK", "YOUTUBE"]);

const VerifySocialSchema = z.object({
  platform: PlatformEnum,
  profileUrl: z.string().trim().min(12).max(320),
});

async function resolveCreatorDocForActor(
  db: ReturnType<typeof getInfluNexAdminServices>["firestore"],
  actorUid: string
) {
  const direct = await db
    .collection("influnex_publicCreatorProfiles")
    .doc(actorUid)
    .get();
  if (direct.exists) {
    return direct;
  }

  const byOwner = await db
    .collection("influnex_publicCreatorProfiles")
    .where("ownerUid", "==", actorUid)
    .get();
  return byOwner.docs[0] ?? null;
}

export async function GET(req: Request) {
  const guard = await verifyApiTokenRequest(req);
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(req.url);
  const rawPlatform = (url.searchParams.get("platform") || "INSTAGRAM")
    .trim()
    .toUpperCase();
  const parsedPlatform = PlatformEnum.safeParse(rawPlatform);
  const platform: VerifiableSocialPlatform = parsedPlatform.success
    ? parsedPlatform.data
    : "INSTAGRAM";

  const code = generateSocialVerificationCode(guard.actorUid, platform);
  return NextResponse.json({
    ok: true,
    platform,
    code,
    instructionTr: `${code} kodunu ${platform} biyografinize veya kanal açıklamanıza ekleyip Doğrula'ya basın.`,
  });
}

export async function POST(req: Request) {
  const guard = await verifyApiMutationRequest(req, {
    endpoint: "/api/v1/creators/verify-social",
    action: "VERIFY_SOCIAL_ACCOUNT",
    allowedRoles: ["CREATOR", "ADMIN"],
    maxRequestsPerMinute: 10,
  });
  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const parsed = VerifySocialSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Lütfen platform ve geçerli https:// profil bağlantısı girin." },
      { status: 400 }
    );
  }

  const { platform, profileUrl } = parsed.data;
  const expectedCode = generateSocialVerificationCode(guard.actorUid, platform);

  try {
    const db = getInfluNexAdminServices().firestore;
    const creatorSnap = await resolveCreatorDocForActor(db, guard.actorUid);
    if (!creatorSnap) {
      return NextResponse.json(
        {
          error:
            "Doğrulama öncesinde lütfen yukarıdan yayıncı profilinizi en az bir kez kaydedin.",
        },
        { status: 409 }
      );
    }

    const result = await verifyPublicSocialProfile({
      url: profileUrl,
      platform,
      expectedCode,
    });

    if (!result.verified) {
      await recordApiMutationAudit({
        endpoint: "/api/v1/creators/verify-social",
        actorUid: guard.actorUid,
        actorRole: guard.actorRole,
        action: "VERIFY_SOCIAL_ATTEMPT_PENDING",
        metadata: {
          creatorId: creatorSnap.id,
          platform,
          blockedByPlatform: result.blockedByPlatform,
        },
      });
      return NextResponse.json(
        {
          ok: false,
          verified: false,
          blockedByPlatform: result.blockedByPlatform,
          code: expectedCode,
          error: result.reasonTr,
        },
        { status: 422 }
      );
    }

    const now = new Date().toISOString();
    const existingData = (creatorSnap.data() as Record<string, unknown>) || {};
    const existingBadges =
      (existingData.verificationBadges as Record<string, unknown>) || {};
    const existingLinks =
      (existingData.socialLinks as Record<string, unknown>) || {};

    const socialAccountId = `soc_${creatorSnap.id}_${platform.toLowerCase()}`;
    const handleMatch = profileUrl.replace(/\/+$/, "").split("/").pop() || "";

    await db
      .collection("influnex_socialAccounts")
      .doc(socialAccountId)
      .set(
        withTenantIsolation({
          id: socialAccountId,
          creatorId: creatorSnap.id,
          ownerUid: guard.actorUid,
          platform,
          handle: handleMatch.replace(/^@/, ""),
          profileUrl,
          followersCount:
            result.verifiedFollowerCount ??
            Number(existingData.totalFollowers || 0),
          engagementRate: Number(existingData.engagementRate || 0),
          metricVerificationSource: result.metricVerificationSource,
          verificationCodeMatched: expectedCode,
          lastFetchedAt: now,
          verifiedAt: now,
        }),
        { merge: true }
      );

    const profileUpdates: Record<string, unknown> = {
      tenantId: INFLUNEX_TENANT_ID,
      socialLinks: {
        ...existingLinks,
        [platform]: profileUrl,
      },
      verificationBadges: {
        ...existingBadges,
        socialVerified: true,
      },
      updatedAt: now,
    };

    if (result.verifiedFollowerCount && result.verifiedFollowerCount > 0) {
      profileUpdates.totalFollowers = result.verifiedFollowerCount;
      profileUpdates.metricVerificationSource = result.metricVerificationSource;
    }

    await db
      .collection("influnex_publicCreatorProfiles")
      .doc(creatorSnap.id)
      .set(profileUpdates, { merge: true });

    invalidateLiveStoreCache("influnex_publicCreatorProfiles");

    await recordApiMutationAudit({
      endpoint: "/api/v1/creators/verify-social",
      actorUid: guard.actorUid,
      actorRole: guard.actorRole,
      action: "VERIFY_SOCIAL_ACCOUNT_SUCCEEDED",
      metadata: {
        creatorId: creatorSnap.id,
        platform,
        metricVerificationSource: result.metricVerificationSource,
        verifiedFollowerCount: result.verifiedFollowerCount ?? null,
      },
    });

    return NextResponse.json({
      ok: true,
      verified: true,
      platform,
      code: expectedCode,
      metricVerificationSource: result.metricVerificationSource,
      verifiedFollowerCount: result.verifiedFollowerCount ?? null,
      message: result.reasonTr,
    });
  } catch (err) {
    console.error("[VERIFY_SOCIAL_FAILED]", err);
    return NextResponse.json(
      { error: "Sosyal hesap doğrulaması sırasında geçici bir hata oluştu." },
      { status: 503 }
    );
  }
}
