import React from "react";
import { ImageResponse } from "next/og";
import { resolveLiveCreatorByUsername } from "@/lib/data/liveStore";
import { formatMinorUnits } from "@/lib/finance/commission";
import { getCategoryNameBySlug } from "@/lib/seo/routeRegistry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> }
) {
  const { username } = await context.params;
  const resolved = await resolveLiveCreatorByUsername(username);
  const creator = resolved.type === "FOUND" ? resolved.profile : null;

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

  const imageRes = new ImageResponse(
    (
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
            {creator?.isInfluencerLeader
              ? "Influencer Lideri • Onaylı Profil"
              : "Onaylı İş Birliği Profili"}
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
            {`${handle} • ${locationLabel}`}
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
            {displayName}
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
            {headline.slice(0, 120)}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "20px",
              color: "#6ee7b7",
              fontWeight: 700,
            }}
          >
            {categories}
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
              <span style={{ fontSize: "16px", color: "#94a3b8" }}>
                TAKİPÇİ
              </span>
              <span style={{ fontSize: "26px", fontWeight: 800 }}>
                {followersText}
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: "16px", color: "#94a3b8" }}>
                PAKET BAŞLANGICI
              </span>
              <span
                style={{ fontSize: "26px", fontWeight: 800, color: "#6ee7b7" }}
              >
                {startingPriceText}
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: "16px", color: "#94a3b8" }}>
                KANALLAR
              </span>
              <span style={{ fontSize: "24px", fontWeight: 700 }}>
                {platformsText}
              </span>
            </div>
          </div>

          <span style={{ fontSize: "19px", fontWeight: 700, color: "#a5b4fc" }}>
            www.influnex.com.tr
          </span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );

  imageRes.headers.set("Cache-Control", "public, max-age=1800, s-maxage=1800");
  return imageRes;
}
