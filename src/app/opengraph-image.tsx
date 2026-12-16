import { ImageResponse } from "next/og";

export const alt =
  "InfluNex — Influencer ve UGC İçerik Üreticileri Pazaryeri";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background:
            "linear-gradient(135deg, #0f172a 0%, #1e1b4b 55%, #312e81 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "14px",
              background: "#4f46e5",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              fontWeight: 900,
              color: "#ffffff",
            }}
          >
            IN
          </div>
          <span
            style={{
              fontSize: "34px",
              fontWeight: 800,
              letterSpacing: "-0.02em",
            }}
          >
            InfluNex
          </span>
          <span
            style={{
              marginLeft: "16px",
              padding: "6px 16px",
              borderRadius: "999px",
              background: "rgba(16, 185, 129, 0.2)",
              border: "1px solid rgba(52, 211, 153, 0.45)",
              color: "#6ee7b7",
              fontSize: "18px",
              fontWeight: 700,
            }}
          >
            Türkiye • 81 İl • 25 Kategori
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              display: "flex",
              fontSize: "58px",
              fontWeight: 900,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
              maxWidth: "980px",
            }}
          >
            Markalar, Influencer ve UGC İçerik Üreticileri Pazaryeri
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "26px",
              color: "#c7d2fe",
              fontWeight: 500,
              maxWidth: "900px",
            }}
          >
            {
              "Yayıncı paket fiyatını belirler ve iş tamamlanınca %85'ini alır. Marka gördüğü fiyatı öder."
            }
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(255, 255, 255, 0.16)",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#cbd5e1",
          }}
        >
          <span>Instagram • TikTok • YouTube • UGC Reklam Videoları</span>
          <span style={{ fontWeight: 700, color: "#a5b4fc" }}>
            www.influnex.com.tr
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
