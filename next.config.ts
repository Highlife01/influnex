import type { NextConfig } from "next";

const securityHeaders = [
  {
    key: "X-DNS-Prefetch-Control",
    value: "on",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "X-Frame-Options",
    value: "SAMEORIGIN",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // `next dev` evaluates its modules with eval(); without this no page hydrates locally.
      `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://*.googletagmanager.com https://apis.google.com https://accounts.google.com`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://images.unsplash.com https://firebasestorage.googleapis.com https://storage.googleapis.com https://lh3.googleusercontent.com https://*.googleusercontent.com https://i.ytimg.com https://img.youtube.com https://www.googletagmanager.com https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://www.google.com/images/cleardot.gif https://www.firmanex.com.tr",
      "media-src 'self' blob: https://firebasestorage.googleapis.com https://storage.googleapis.com",
      "font-src 'self' data:",
      "connect-src 'self' https://*.googleapis.com https://apis.google.com https://*.firebaseio.com https://*.firebaseapp.com https://www.googletagmanager.com https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://www.google.com/images/cleardot.gif",
      "frame-src 'self' https://www.googletagmanager.com https://accounts.google.com https://*.firebaseapp.com",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  distDir: process.env.INFLUNEX_BUILD_DIR || ".next",
  serverExternalPackages: ["imapflow", "mailparser", "sanitize-html"],
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "firebasestorage.googleapis.com",
      },
      {
        protocol: "https",
        hostname: "storage.googleapis.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "i.ytimg.com",
      },
      {
        protocol: "https",
        hostname: "img.youtube.com",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/:locale(tr|en)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=300, stale-while-revalidate=3600",
          },
        ],
      },
      {
        source: "/:locale(tr|en)/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=300, stale-while-revalidate=3600",
          },
        ],
      },
      {
        source:
          "/:locale(tr|en)/:page(hakkimizda|about|nasil-calisir|how-it-works|sozluk|glossary|karsilastirma|compare|influencer-reklam-fiyatlari|pricing|reklam-yuzu|advertising-faces|model-cast|models-cast|marka-tarama|brand-scan|blog)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=60, s-maxage=1800, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/:locale(tr|en)/:page(blog|hukuki|hizmetler)/:slug*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=60, s-maxage=1800, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source:
          "/:asset(logo\\.png|icon-mark\\.png|favicon\\.png|apple-touch-icon\\.png|icon\\.svg)",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
          },
        ],
      },
      {
        source: "/:locale(tr|en)/:section(admin|yonetim|panel|giris|kayit)",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate",
          },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/:locale(tr|en)/:section(admin|yonetim|panel|yayinci|reklamveren)/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate",
          },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/og/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/api/v1/creators",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
          },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/api/v1/campaigns",
        missing: [{ type: "query", key: "mine" }],
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=30, s-maxage=180, stale-while-revalidate=300",
          },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/api/v1/openapi",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
          },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/api/v1/categories",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
          },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/api/v1/category-pricing",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
          },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            // Dev chunk names carry no hash, so caching them would keep serving old code.
            value:
              process.env.NODE_ENV === "development"
                ? "no-store"
                : "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [
        {
          source: "/.well-known/ai-plugin.json",
          destination: "/ai-plugin.json",
        },
        {
          source: "/.well-known/agent.json",
          destination: "/agent.json",
        },
        {
          source: "/.well-known/llms.txt",
          destination: "/llms.txt",
        },
        {
          source: "/:key([A-Za-z0-9_-]{8,128}).txt",
          destination: "/indexnow-key?requested=:key",
        },
      ],
      fallback: [],
    };
  },
  async redirects() {
    // Root "/" and alternate host redirects are handled centrally in src/middleware.ts
    // so every alternate domain reaches https://www.influnex.com.tr/tr in a single 301 hop.
    return [];
  },
};

export default nextConfig;
