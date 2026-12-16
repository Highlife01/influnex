import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EDITORIAL_BLOG_POSTS } from "@/lib/data/blogAndLegal";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
} from "@/lib/seo/jsonLd";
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
  const post = EDITORIAL_BLOG_POSTS.find(
    (p) => p.slug === slug && p.status === "PUBLISHED"
  );
  if (!post) {
    return { title: "Yazı Bulunamadı", robots: { index: false, follow: false } };
  }
  const baseMetadata = buildBilingualPageMetadata({
    title: locale === "tr" ? post.titleTr : post.titleEn,
    description: locale === "tr" ? post.summaryTr : post.summaryEn,
    trPath: `/tr/blog/${post.slug}`,
    enPath: `/en/blog/${post.slug}`,
    locale,
    ogType: "article",
  });
  return {
    ...baseMetadata,
    openGraph: {
      ...baseMetadata.openGraph,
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
  const post = EDITORIAL_BLOG_POSTS.find(
    (p) => p.slug === slug && p.status === "PUBLISHED"
  );
  if (!post) notFound();

  const paragraphs = locale === "tr" ? post.contentTr : post.contentEn;
  const wordCount = paragraphs
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
  const readingMinutes =
    post.readingMinutes ?? Math.max(2, Math.round(wordCount / 140));
  const tldrText =
    (locale === "tr" ? post.tldrTr : post.tldrEn) ||
    (locale === "tr" ? post.summaryTr : post.summaryEn);
  const faqItems = (post.faqs ?? []).map((f) => ({
    question: locale === "tr" ? f.questionTr : f.questionEn,
    answer: locale === "tr" ? f.answerTr : f.answerEn,
  }));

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
    wordCount,
    timeRequired: `PT${readingMinutes}M`,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", ".geo-summary", ".geo-answer"],
    },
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
  "/tr/sozluk": { href: "/en/glossary", label: "Influencer & UGC Glossary" },
  "/tr/karsilastirma": { href: "/en/compare", label: "Model & Rate Comparison" },
  "/tr/influencer/turkiye": { href: "/en/creators/turkiye", label: "Türkiye 81 Provinces Directory" },
};

      return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <JsonLd data={articleJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      {faqItems.length > 0 ? <JsonLd data={buildFaqJsonLd(faqItems)} /> : null}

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
        {post.updatedAt.slice(0, 10)} •{" "}
        {locale === "tr"
          ? `Tahmini okuma: ${readingMinutes} dk`
          : `${readingMinutes} min read`}
      </p>

      <div className="geo-summary mt-5 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 text-sm leading-relaxed text-slate-800">
        <p className="text-xs font-extrabold uppercase tracking-wide text-indigo-800">
          {locale === "tr" ? "Kısa Özet (TL;DR)" : "Key Summary (TL;DR)"}
        </p>
        <p className="mt-1">{tldrText}</p>
      </div>

      <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-700">
        {paragraphs.map(
          (paragraph, index) => (
            <p key={index}>{paragraph}</p>
          )
        )}
      </div>

      {faqItems.length > 0 ? (
        <section className="mt-10 space-y-3">
          <h2 className="text-base font-extrabold text-slate-900">
            {locale === "tr" ? "Sık Sorulan Sorular" : "Frequently Asked Questions"}
          </h2>
          {faqItems.map((faq) => (
            <div
              key={faq.question}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <h3 className="text-sm font-bold text-slate-900">{faq.question}</h3>
              <p className="geo-answer mt-1 text-sm text-slate-600">
                {faq.answer}
              </p>
            </div>
          ))}
        </section>
      ) : null}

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
