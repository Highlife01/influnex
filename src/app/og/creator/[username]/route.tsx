import React from "react";
import { ImageResponse } from "next/og";
import { resolveLiveCreatorByUsername } from "@/lib/data/liveStore";
import { formatMinorUnits } from "@/lib/finance/commission";
import { getCategoryNameBySlug } from "@/lib/seo/routeRegistry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function renderCreatorOgElement(params: {
  displayName: string;
  handle: string;
  locationLabel: string;
  categories: string;
  followersText: string;
  startingPriceText: string;
  platformsText: string;
  headline: string;
  badgeText: string;
}) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "52px 60px",
        background:
          "linear-gradient(135deg, #0f172a 0%, #1e1b4b 58%, #312e81 100%)",
        color: "#ffffff",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div
            style={{
              width: "46px",
              height: "46px",
              borderRadius: "12px",
              background: "#4f46e5",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "24px",
              fontWeight: 900,
              color: "#ffffff",
            }}
          >
            IN
          </div>
          <span style={{ fontSize: "30px", fontWeight: 800 }}>InfluNex</span>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            padding: "8px 18px",
            borderRadius: "999px",
            background: "rgba(16, 185, 129, 0.2)",
            border: "1px solid rgba(52, 211, 153, 0.45)",
            color: "#6ee7b7",
            fontSize: "19px",
            fontWeight: 700,
          }}
        >
          {params.badgeText}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        <div
          style={{
            display: "flex",
            fontSize: "22px",
            fontWeight: 700,
            color: "#a5b4fc",
          }}
        >
          {`${params.handle} • ${params.locationLabel}`}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: "54px",
            fontWeight: 900,
            lineHeight: 1.08,
            letterSpacing: "-0.03em",
          }}
        >
          {params.displayName}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: "24px",
            color: "#cbd5e1",
            maxWidth: "960px",
            lineHeight: 1.35,
          }}
        >
          {params.headline.slice(0, 120)}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: "20px",
            color: "#6ee7b7",
            fontWeight: 700,
          }}
        >
          {params.categories}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderTop: "1px solid rgba(255, 255, 255, 0.16)",
          paddingTop: "24px",
        }}
      >
        <div style={{ display: "flex", gap: "42px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "16px", color: "#94a3b8" }}>TAKİPÇİ</span>
            <span style={{ fontSize: "26px", fontWeight: 800 }}>
              {params.followersText}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "16px", color: "#94a3b8" }}>
              PAKET BAŞLANGICI
            </span>
            <span
              style={{ fontSize: "26px", fontWeight: 800, color: "#6ee7b7" }}
            >
              {params.startingPriceText}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "16px", color: "#94a3b8" }}>KANALLAR</span>
            <span style={{ fontSize: "24px", fontWeight: 700 }}>
              {params.platformsText}
            </span>
          </div>
        </div>

        <span style={{ fontSize: "19px", fontWeight: 700, color: "#a5b4fc" }}>
          www.influnex.com.tr
        </span>
      </div>
    </div>
  );
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> }
) {
  const { username } = await context.params;
  let creator = null;
  try {
    const resolved = await resolveLiveCreatorByUsername(username);
    creator = resolved.type === "FOUND" ? resolved.profile : null;
  } catch {
    creator = null;
  }

  const displayName = creator?.displayName ?? "InfluNex Yayıncı Vitrini";
  const handle = creator ? `@${creator.username}` : "@influnex";
  const locationLabel = creator?.cityNameTr
    ? `${creator.cityNameTr}, Türkiye`
    : "Türkiye • 81 İl";
  const categories = creator
    ? creator.categorySlugs
        .slice(0, 2)
        .map((s) => getCategoryNameBySlug(s, "tr"))
        .join(" • ")
    : "Instagram • TikTok • YouTube • UGC";
  const followersText =
    creator && creator.totalFollowers > 0
      ? creator.totalFollowers.toLocaleString("tr-TR")
      : "Açık Profil";
  const startingPriceText =
    creator && creator.startingPriceMinorUnits > 0
      ? formatMinorUnits(creator.startingPriceMinorUnits)
      : "Özel Teklif";
  const platformsText =
    creator && creator.platforms.length > 0
      ? creator.platforms.join(" • ")
      : "Instagram • UGC";
  const headline =
    creator?.headlineTr ||
    "Markalar için doğrulanmış influencer ve UGC iş birliği profili";
  const badgeText = creator?.isInfluencerLeader
    ? "Influencer Lideri • Onaylı Profil"
    : "Onaylı İş Birliği Profili";

  try {
    const imageRes = new ImageResponse(
      renderCreatorOgElement({
        displayName,
        handle,
        locationLabel,
        categories,
        followersText,
        startingPriceText,
        platformsText,
        headline,
        badgeText,
      }),
      { width: 1200, height: 630 }
    );
    const pngBuffer = await imageRes.arrayBuffer();
    return new Response(pngBuffer, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=1800, s-maxage=1800",
      },
    });
  } catch {
    const fallbackRes = new ImageResponse(
      renderCreatorOgElement({
        displayName: "InfluNex Creator Showcase",
        handle: `@${username.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 32) || "influnex"}`,
        locationLabel: "Türkiye",
        categories: "Instagram • TikTok • YouTube • UGC",
        followersText: "Verified Profile",
        startingPriceText: "85% Creator Payout",
        platformsText: "Instagram • UGC",
        headline: "Verified Influencer & UGC Creator Marketplace",
        badgeText: "InfluNex",
      }),
      { width: 1200, height: 630 }
    );
    const fallbackBuffer = await fallbackRes.arrayBuffer();
    return new Response(fallbackBuffer, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=300, s-maxage=300",
      },
    });
  }
}
