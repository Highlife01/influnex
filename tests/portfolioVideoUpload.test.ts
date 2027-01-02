import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockBucketSave } = vi.hoisted(() => ({
  mockBucketSave: vi.fn(),
}));

vi.mock("@/lib/firebase/admin", async () => {
  const { fakeAuth, fakeFirestore } = await import("./helpers/fakeAdmin");
  return {
    FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
    getInfluNexAdminServices: () => ({ auth: fakeAuth, firestore: fakeFirestore }),
    getInfluNexAdminStorageBucket: () => ({
      name: "karacateknik-b202f.firebasestorage.app",
      file: (objectPath: string) => ({
        save: (buffer: Buffer, options: unknown) =>
          mockBucketSave(objectPath, buffer, options),
      }),
    }),
  };
});

import { POST as uploadPortfolioVideo } from "@/app/api/v1/creators/me/portfolio-video/route";
import { POST as upsertOwnProfile } from "@/app/api/v1/creators/me/route";
import { invalidateLiveStoreCache } from "@/lib/data/liveStore";
import { resetApiRateLimitBuckets } from "@/lib/security/apiGuard";
import {
  isDirectPortfolioVideoUrl,
  MAX_PORTFOLIO_ITEMS,
  MAX_PORTFOLIO_VIDEO_BYTES,
  normalizePortfolioItems,
  resolvePortfolioThumbnail,
  validatePortfolioVideoUpload,
} from "@/lib/social/portfolioUtils";
import {
  jsonRequest,
  readDoc,
  resetFakeAdmin,
  signInAs,
} from "./helpers/fakeAdmin";

function makeMp4Buffer(size = 32): Buffer {
  const buf = Buffer.alloc(Math.max(16, size), 0);
  // Size box + ISO-BMFF `ftypmp42`
  buf.writeUInt32BE(0x00000018, 0);
  buf.write("ftypmp42", 4, "ascii");
  return buf;
}

describe("Portfolio 10-video limit & Cloud Storage upload flow", () => {
  beforeEach(() => {
    resetFakeAdmin();
    resetApiRateLimitBuckets();
    invalidateLiveStoreCache();
    mockBucketSave.mockReset();
    mockBucketSave.mockResolvedValue(undefined);
  });

  it("supports up to 10 portfolio items, detects direct MP4 URLs, and validates binary signatures", () => {
    expect(MAX_PORTFOLIO_ITEMS).toBe(10);

    const elevenItems = Array.from({ length: 11 }, (_, idx) => ({
      id: `pf_${idx + 1}`,
      title: `Örnek Video ${idx + 1}`,
      platform: "INSTAGRAM",
      format: "REEL",
      contentUrl: `https://firebasestorage.googleapis.com/v0/b/karacateknik-b202f.firebasestorage.app/o/influnex%2Fpublic%2Fcreators%2Fu1%2Fvideo_${idx + 1}.mp4?alt=media&token=tok${idx}`,
    }));
    const normalized = normalizePortfolioItems(elevenItems, "guzellik");
    expect(normalized).toHaveLength(10);
    expect(normalized[9]!.id).toBe("pf_10");

    expect(isDirectPortfolioVideoUrl(elevenItems[0]!.contentUrl)).toBe(true);
    expect(
      isDirectPortfolioVideoUrl("https://www.instagram.com/guldkoc/reel/DdTk6LpOFws/")
    ).toBe(false);
    expect(isDirectPortfolioVideoUrl("javascript:alert(1)")).toBe(false);

    const validMp4 = validatePortfolioVideoUpload(
      makeMp4Buffer(),
      "video/mp4",
      "reel.mp4"
    );
    expect(validMp4).toEqual({ ok: true, ext: "mp4", mimeType: "video/mp4" });

    const spoofed = validatePortfolioVideoUpload(
      Buffer.from("<html><script>alert(1)</script></html>"),
      "video/mp4",
      "evil.mp4"
    );
    expect(spoofed.ok).toBe(false);

    const webmBytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]);
    expect(validatePortfolioVideoUpload(webmBytes, "video/webm", "clip.webm")).toEqual({
      ok: true,
      ext: "webm",
      mimeType: "video/webm",
    });

    const tooLarge = new Uint8Array(MAX_PORTFOLIO_VIDEO_BYTES + 1);
    tooLarge[4] = 0x66;
    tooLarge[5] = 0x74;
    tooLarge[6] = 0x79;
    tooLarge[7] = 0x70;
    expect(validatePortfolioVideoUpload(tooLarge, "video/mp4", "big.mp4").ok).toBe(
      false
    );
  });

  it("persists 10 portfolio videos on /api/v1/creators/me and rejects 11", async () => {
    const buildItems = (count: number) =>
      Array.from({ length: count }, (_, idx) => ({
        id: `pf_v_${idx + 1}`,
        title: `Video Örneği ${idx + 1}`,
        platform: "UGC" as const,
        format: "SHORT" as const,
        contentUrl: `https://firebasestorage.googleapis.com/v0/b/karacateknik-b202f.firebasestorage.app/o/influnex%2Fpublic%2Fcreators%2Fcr_ten%2Fvid_${idx + 1}.mp4?alt=media&token=t${idx}`,
      }));

    signInAs("cr_ten", "CREATOR");
    const okRes = await upsertOwnProfile(
      jsonRequest("/api/v1/creators/me", {
        displayName: "On Video Üretici",
        username: "on-video-uretici",
        citySlug: "istanbul",
        cityNameTr: "İstanbul",
        categorySlug: "guzellik",
        platform: "UGC",
        followers: 25000,
        portfolio: buildItems(10),
      })
    );
    expect(okRes.status).toBe(200);
    const saved = readDoc("influnex_publicCreatorProfiles", "cr_ten");
    expect((saved?.portfolio as unknown[])?.length).toBe(10);

    signInAs("cr_ten", "CREATOR");
    const overRes = await upsertOwnProfile(
      jsonRequest("/api/v1/creators/me", {
        displayName: "On Video Üretici",
        username: "on-video-uretici",
        citySlug: "istanbul",
        cityNameTr: "İstanbul",
        categorySlug: "guzellik",
        platform: "UGC",
        followers: 25000,
        portfolio: buildItems(11),
      })
    );
    expect(overRes.status).toBe(400);

    // Regression: re-submitting saved SVG placeholder thumbnails (>1000 chars),
    // data URI avatar, and self-reported averageViews must succeed.
    const svgThumb = resolvePortfolioThumbnail(
      "INSTAGRAM",
      "REEL",
      "572 bin izlenme: Ornek Reels videosu",
      "https://www.instagram.com/reel/DgenGCIMYbT/"
    );
    expect(svgThumb.length).toBeGreaterThan(1000);
    const dataUriAvatar = `data:image/jpeg;base64,${"A".repeat(1200)}`;
    signInAs("cr_ten", "CREATOR");
    const updateWithThumbRes = await upsertOwnProfile(
      jsonRequest("/api/v1/creators/me", {
        displayName: "Seyran Akalın",
        username: "on-video-uretici",
        citySlug: "istanbul",
        cityNameTr: "İstanbul",
        categorySlug: "guzellik",
        platform: "INSTAGRAM",
        followers: 7864,
        averageViews: 120000,
        avatarUrl: dataUriAvatar,
        portfolio: [
          {
            id: "pf_long_svg",
            title: "Örnek Reels",
            platform: "INSTAGRAM",
            format: "REEL",
            contentUrl: "https://www.instagram.com/reel/DgenGCIMYbT/",
            thumbnailUrl: svgThumb,
          },
        ],
      })
    );
    expect(updateWithThumbRes.status).toBe(200);
    const updatedDoc = readDoc("influnex_publicCreatorProfiles", "cr_ten");
    expect(updatedDoc?.totalFollowers).toBe(7864);
    expect(updatedDoc?.averageViews).toBe(120000);
    expect(updatedDoc?.avatarUrl).toBe(dataUriAvatar);

    // Proxy avatar path from liveStore must preserve stored raster data URI
    signInAs("cr_ten", "CREATOR");
    const proxySaveRes = await upsertOwnProfile(
      jsonRequest("/api/v1/creators/me", {
        displayName: "Seyran Akalın",
        username: "on-video-uretici",
        citySlug: "istanbul",
        cityNameTr: "İstanbul",
        categorySlug: "guzellik",
        platform: "INSTAGRAM",
        followers: 7864,
        averageViews: 120000,
        avatarUrl: "/creator-avatar/on-video-uretici?v=1223",
      })
    );
    expect(proxySaveRes.status).toBe(200);
    expect(readDoc("influnex_publicCreatorProfiles", "cr_ten")?.avatarUrl).toBe(
      dataUriAvatar
    );
  });

  it("enforces role/IDOR/magic-byte security on /api/v1/creators/me/portfolio-video and stores valid MP4s under isolated creator path", async () => {
    const makeVideoReq = (
      bytes: Buffer,
      filename: string,
      mimeType: string,
      targetCreatorId?: string
    ) => {
      const form = new FormData();
      form.append(
        "file",
        new File([new Uint8Array(bytes)], filename, { type: mimeType })
      );
      if (targetCreatorId) {
        form.append("targetCreatorId", targetCreatorId);
      }
      return new Request(
        "https://www.influnex.com.tr/api/v1/creators/me/portfolio-video",
        {
          method: "POST",
          headers: { Authorization: "Bearer test-token" },
          body: form,
        }
      );
    };

    // Advertiser role rejected
    signInAs("adv_1", "ADVERTISER");
    const advRes = await uploadPortfolioVideo(
      makeVideoReq(makeMp4Buffer(), "clip.mp4", "video/mp4")
    );
    expect(advRes.status).toBe(403);

    // Non-admin IDOR targetCreatorId rejected
    signInAs("cr_1", "CREATOR");
    const idorRes = await uploadPortfolioVideo(
      makeVideoReq(makeMp4Buffer(), "clip.mp4", "video/mp4", "cr_other")
    );
    expect(idorRes.status).toBe(403);

    // Non-video payload disguised as video/mp4 rejected
    signInAs("cr_1", "CREATOR");
    const fakeRes = await uploadPortfolioVideo(
      makeVideoReq(Buffer.from("not-a-video"), "fake.mp4", "video/mp4")
    );
    expect(fakeRes.status).toBe(400);
    expect(mockBucketSave).not.toHaveBeenCalled();

    // Valid MP4 upload by creator succeeds and stores under isolated path
    signInAs("cr_1", "CREATOR");
    const okRes = await uploadPortfolioVideo(
      makeVideoReq(makeMp4Buffer(64), "ornek_reels.mp4", "video/mp4")
    );
    expect(okRes.status).toBe(201);
    const body = (await okRes.json()) as {
      ok: boolean;
      contentUrl: string;
      objectPath: string;
      mimeType: string;
      sizeBytes: number;
    };
    expect(body.ok).toBe(true);
    expect(body.objectPath).toMatch(/^influnex\/public\/creators\/cr_1\/video_.*\.mp4$/);
    expect(body.contentUrl).toContain(
      "https://firebasestorage.googleapis.com/v0/b/karacateknik-b202f.firebasestorage.app/o/"
    );
    expect(body.contentUrl).toContain("alt=media&token=");
    expect(body.mimeType).toBe("video/mp4");
    expect(body.sizeBytes).toBe(64);
    expect(mockBucketSave).toHaveBeenCalledTimes(1);

    // Admin can upload cleanly for target creator ID
    signInAs("admin_1", "ADMIN");
    const adminRes = await uploadPortfolioVideo(
      makeVideoReq(makeMp4Buffer(48), "gul.mp4", "video/mp4", "jU8Kzu4IoFULfPgyvSo63Pumeeh1")
    );
    expect(adminRes.status).toBe(201);
    const adminBody = (await adminRes.json()) as { objectPath: string };
    expect(adminBody.objectPath).toMatch(
      /^influnex\/public\/creators\/jU8Kzu4IoFULfPgyvSo63Pumeeh1\/video_.*\.mp4$/
    );
  });
});
