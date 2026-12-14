import type { Metadata } from "next";
import Link from "next/link";
import { EDITORIAL_BLOG_POSTS } from "@/lib/data/blogAndLegal";
import { normalizeLocale } from "@/lib/i18n/dictionary";
import { localizedPath } from "@/lib/i18n/paths";
import {
  buildBlogIndexJsonLd,
  buildBreadcrumbJsonLd,
} from "@/lib/seo/jsonLd";
import { buildBilingualPageMetadata } from "@/lib/seo/routeRegistry";
import { JsonLd } from "@/components/JsonLd";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  return buildBilingualPageMetadata({
    title:
      locale === "tr"
        ? "Influencer Pazarlama ve UGC Rehberi — Blog"
        : "Influencer Marketing & UGC Guides — Blog",
    description:
      locale === "tr"
        ? "Influencer reklamı nasıl verilir, fiyatlar nasıl hesaplanır, UGC içerik üreticileriyle nasıl çalışılır ve Ticaret Bakanlığı reklam mevzuatı rehberleri."
        : "Guides on influencer marketing, creator earnings, brand pricing, UGC collaborations, and ad disclosure.",
    trPath: "/tr/blog",
    enPath: "/en/blog",
    locale,
  });
}

export default async function BlogIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const pagePath = locale === "tr" ? "/tr/blog" : "/en/blog";
  const blogJsonLd = buildBlogIndexJsonLd({
    name:
      locale === "tr"
        ? "InfluNex Blog & GEO Bilgi Merkezi"
        : "InfluNex Blog & GEO Knowledge Hub",
    description:
      locale === "tr"
        ? "Editoryal kontrolden geçmiş, gerçek platform kurallarına ve Türkiye reklam mevzuatına dayanan influencer pazarlama rehberleri."
        : "Editorial guides grounded in real marketplace mechanics and digital advertising disclosure rules.",
    path: pagePath,
    locale,
    posts: EDITORIAL_BLOG_POSTS.filter((p) => p.status === "PUBLISHED").map(
      (p) => ({
        slug: p.slug,
        title: locale === "tr" ? p.titleTr : p.titleEn,
        datePublished: p.publishedAt,
        dateModified: p.updatedAt,
      })
    ),
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "InfluNex", path: `/${locale}` },
    { name: "Blog", path: pagePath },
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <JsonLd data={blogJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <h1 className="text-3xl font-extrabold text-slate-900">
        {locale === "tr"
          ? "InfluNex Blog & GEO Bilgi Merkezi"
          : "InfluNex Blog & GEO Knowledge Hub"}
      </h1>
      <p className="mt-2 max-w-3xl text-sm text-slate-600">
        {locale === "tr"
          ? "Editoryal kontrolden geçmiş, gerçek platform kurallarına ve Türkiye reklam mevzuatına dayanan influencer pazarlama rehberleri."
          : "Editorial guides grounded in real marketplace mechanics and digital advertising disclosure rules."}
      </p>

      <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
        <Link
          href={localizedPath(locale, "glossary")}
          className="rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-indigo-800 hover:bg-indigo-100"
        >
          {locale === "tr" ? "Terimler Sözlüğü →" : "Creator Glossary →"}
        </Link>
        <Link
          href={localizedPath(locale, "compare")}
          className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-slate-700 hover:border-indigo-400"
        >
          {locale === "tr" ? "Ajans vs InfluNex Karşılaştırması →" : "Agencies vs InfluNex →"}
        </Link>
        <Link
          href={localizedPath(locale, "pricing")}
          className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-slate-700 hover:border-indigo-400"
        >
          {locale === "tr" ? "Canlı Pazar Fiyat Verileri →" : "Live Market Benchmarks →"}
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        {EDITORIAL_BLOG_POSTS.filter((p) => p.status === "PUBLISHED").map((post) => (
          <article
            key={post.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
          >
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                {post.categorySlug}
              </span>
              <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                <Link
                  href={`/${locale}/blog/${post.slug}`}
                  className="hover:text-indigo-600"
                >
                  {locale === "tr" ? post.titleTr : post.titleEn}
                </Link>
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {locale === "tr" ? post.summaryTr : post.summaryEn}
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>{post.authorName}</span>
              <Link
                href={`/${locale}/blog/${post.slug}`}
                className="font-bold text-indigo-600 hover:underline"
              >
                {locale === "tr" ? "Rehberi Oku →" : "Read Guide →"}
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
