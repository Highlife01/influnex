import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EDITORIAL_BLOG_POSTS } from "@/lib/data/blogAndLegal";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import { buildBreadcrumbJsonLd } from "@/lib/seo/jsonLd";
import {
  buildBilingualPageMetadata,
  SITE_BASE_URL,
} from "@/lib/seo/routeRegistry";
import { JsonLd } from "@/components/JsonLd";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = normalizeLocale(rawLocale);
  const post = EDITORIAL_BLOG_POSTS.find((p) => p.slug === slug);
  if (!post) {
    return { title: "Yazı Bulunamadı", robots: { index: false, follow: false } };
  }
  return {
    ...buildBilingualPageMetadata({
      title: locale === "tr" ? post.titleTr : post.titleEn,
      description: locale === "tr" ? post.summaryTr : post.summaryEn,
      trPath: `/tr/blog/${post.slug}`,
      enPath: `/en/blog/${post.slug}`,
      locale,
      ogType: "article",
    }),
    openGraph: {
      title: `${locale === "tr" ? post.titleTr : post.titleEn} | InfluNex`,
      description: locale === "tr" ? post.summaryTr : post.summaryEn,
      url: `${SITE_BASE_URL}/${locale}/blog/${post.slug}`,
      siteName: "InfluNex",
      locale: locale === "tr" ? "tr_TR" : "en_US",
      type: "article",
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      authors: [post.authorName],
    },
  };
}

export default async function BlogPostDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = normalizeLocale(rawLocale);
  const post = EDITORIAL_BLOG_POSTS.find((p) => p.slug === slug);
  if (!post) notFound();

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${SITE_BASE_URL}/${locale}/blog/${post.slug}#article`,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${SITE_BASE_URL}/${locale}/blog/${post.slug}`,
    },
    inLanguage: locale === "tr" ? "tr-TR" : "en-US",
    articleSection: post.categorySlug,
    headline: locale === "tr" ? post.titleTr : post.titleEn,
    description: locale === "tr" ? post.summaryTr : post.summaryEn,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: {
      "@type": "Organization",
      name: post.authorName,
      url: SITE_BASE_URL,
    },
    publisher: { "@id": `${SITE_BASE_URL}/#organization` },
  };

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    { name: "Blog", path: `/${locale}/blog` },
    {
      name: locale === "tr" ? post.titleTr : post.titleEn,
      path: `/${locale}/blog/${post.slug}`,
    },
  ]);

const EN_RELATED_PATH_MAP: Record<string, { href: string; label: string }> = {
  "/tr/influencer": { href: "/en/creators", label: "Explore Creators" },
  "/tr/hizmetler/instagram-reels": { href: "/en/hizmetler/instagram-reels", label: "Instagram Reels Services" },
  "/tr/influencer-reklam-fiyatlari": { href: "/en/influencer-reklam-fiyatlari", label: "Creator Rates & Pricing" },
  "/tr/nasil-calisir": { href: "/en/how-it-works", label: "How It Works" },
  "/tr/ugc": { href: "/en/ugc-creators", label: "UGC Creators" },
  "/tr/ugc/istanbul": { href: "/en/ugc-creators/istanbul", label: "Istanbul UGC Creators" },
  "/tr/influencer/otomotiv": { href: "/en/creators/automotive", label: "Automotive Creators" },
  "/tr/influencer/adana/otomotiv": { href: "/en/creators/adana/automotive", label: "Adana Automotive Creators" },
  "/tr/kampanyalar": { href: "/en/campaigns", label: "Open Campaigns" },
  "/tr/marka-tarama": { href: "/en/brand-scan", label: "Free Brand Scan" },
  "/tr/hukuki/komisyon-politikasi": { href: "/en/hukuki/komisyon-politikasi", label: "Commission & Payout Policy" },
};

      return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <JsonLd data={articleJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
        <Link href={`/${locale}`} className="hover:text-indigo-600">
          InfluNex
        </Link>{" "}
        /{" "}
        <Link href={`/${locale}/blog`} className="hover:text-indigo-600">
          Blog
        </Link>{" "}
        /{" "}
        <span className="font-semibold text-slate-800">
          {locale === "tr" ? post.titleTr : post.titleEn}
        </span>
      </nav>

      <h1 className="mt-4 text-3xl font-extrabold text-slate-900">
        {locale === "tr" ? post.titleTr : post.titleEn}
      </h1>
      <p className="mt-2 text-xs text-slate-500">
        {locale === "tr" ? "Yazar:" : "Author:"} {post.authorName} •{" "}
        {locale === "tr" ? "Son Güncelleme:" : "Updated:"}{" "}
        {post.updatedAt.slice(0, 10)}
      </p>

      <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-700">
        {(locale === "tr" ? post.contentTr : post.contentEn).map(
          (paragraph, index) => (
            <p key={index}>{paragraph}</p>
          )
        )}
      </div>

      <section className="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <h2 className="text-sm font-bold text-slate-900">
          {locale === "tr"
            ? "İlgili Kategori ve Influencer Listeleri"
            : "Related Categories & Creator Lists"}
        </h2>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {post.relatedPaths.map((rel) => {
            const localized =
              locale === "en" ? EN_RELATED_PATH_MAP[rel.href] : undefined;
            const targetHref = localized?.href ?? rel.href;
            const targetLabel = localized?.label ?? rel.label;
            return (
              <Link
                key={targetHref}
                href={targetHref}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-indigo-700 hover:border-indigo-400"
              >
                {targetLabel} →
              </Link>
            );
          })}
        </div>
      </section>
    </article>
  );
}
