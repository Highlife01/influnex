import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Script from "next/script";
import { ChunkErrorRecovery } from "@/components/ChunkErrorRecovery";
import { UtmAttributionTracker } from "@/components/UtmAttributionTracker";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.influnex.com.tr"
  ),
  title: {
    default: "InfluNex | Markalar, Influencer ve UGC İçerik Üreticileri Pazaryeri",
    template: "%s | InfluNex",
  },
  description:
    "Markanız için Instagram, TikTok, YouTube influencer'larını ve UGC içerik üreticilerini keşfedin. Yayıncı işin %85'ini alır, reklamveren gördüğü paket fiyatını öder.",
  applicationName: "InfluNex",
  category: "marketing",
  keywords: [
    "influencer pazarlama",
    "ugc içerik üreticisi",
    "instagram influencer",
    "tiktok reklam",
    "youtube iş birliği",
    "influencer reklam fiyatları",
    "türkiye influencer pazaryeri",
  ],
  manifest: "/manifest.webmanifest",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.png?v=2", sizes: "512x512", type: "image/png" },
      { url: "/icon-mark.png?v=2", type: "image/png" },
      { url: "/icon.svg?v=2", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.png?v=2",
    apple: [{ url: "/apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    siteName: "InfluNex",
    type: "website",
    locale: "tr_TR",
    alternateLocale: ["en_US"],
  },
  twitter: {
    card: "summary_large_image",
    title: "InfluNex | Markalar, Influencer ve UGC İçerik Üreticileri Pazaryeri",
    description:
      "Markanız için Instagram, TikTok, YouTube influencer'larını ve UGC içerik üreticilerini keşfedin. Yayıncı işin %85'ini alır, reklamveren gördüğü paket fiyatını öder.",
  },
};

export const viewport: Viewport = {
  themeColor: "#1e1b4b",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = (await headers()).get("x-influnex-locale") === "en" ? "en" : "tr";

  return (
    <html lang={locale} dir="ltr">
      <head>
        <link rel="preconnect" href="https://www.googletagmanager.com" />
        <link
          rel="alternate"
          type="text/markdown"
          title="InfluNex GEO Knowledge Base"
          href="/llms.txt"
        />
        <link
          rel="alternate"
          type="text/markdown"
          title="InfluNex Complete AI Knowledge Base"
          href="/llms-full.txt"
        />
        <link
          rel="alternate"
          type="application/rss+xml"
          title="InfluNex RSS Akışı"
          href="/rss.xml"
        />
        <link
          rel="alternate"
          type="application/json"
          title="InfluNex Structured GEO Facts"
          href="/geo-facts.json"
        />
        <link
          rel="describedby"
          type="application/openapi+json"
          href="/api/v1/openapi"
        />
        <link
          rel="sitemap"
          type="application/xml"
          title="InfluNex XML Sitemap"
          href="/sitemap.xml"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var h=window.location.hostname.toLowerCase();if(h==="influnex.web.app"||h==="influnex.firebaseapp.com"||h==="influnex.com.tr"||h.endsWith(".web.app")||h.endsWith(".firebaseapp.com")){window.location.replace("https://www.influnex.com.tr"+window.location.pathname+window.location.search+window.location.hash);}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen bg-white text-slate-900 antialiased">
        <Script id="gtm-datalayer" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-8DTL72STQW');
window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});`}
        </Script>
        <Script
          id="ga4-loader"
          strategy="afterInteractive"
          src="https://www.googletagmanager.com/gtag/js?id=G-8DTL72STQW"
        />
        <Script
          id="gtm-loader"
          strategy="afterInteractive"
          src="https://www.googletagmanager.com/gtm.js?id=GTM-M6RZNM4Q"
        />
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-M6RZNM4Q"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
            title="Google Tag Manager"
          />
        </noscript>
        {children}
        <UtmAttributionTracker />
        <ChunkErrorRecovery />
        <WhatsAppButton />
      </body>
    </html>
  );
}
