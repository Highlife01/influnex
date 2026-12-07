import { NextResponse } from "next/server";

export async function GET() {
  const manifest = {
    name: "InfluNex — Influencer & UGC Pazaryeri",
    short_name: "InfluNex",
    description:
      "Markalar ve yayıncılar burada buluşuyor. Yayıncı işin %85'ini alır, reklamveren gördüğü paket fiyatını öder.",
    start_url: "/tr",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1e1b4b",
    lang: "tr-TR",
    icons: [
      {
        src: "/favicon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable",
      },
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };

  return NextResponse.json(manifest, {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
