import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import {
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  Link2,
  MapPin,
  QrCode,
  Share2,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { CopyTextButton } from "@/components/CopyTextButton";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { PLATFORM_LABELS } from "@/lib/data/catalog";
import {
  getLiveCreatorServices,
  resolveLiveCreatorByUsername,
} from "@/lib/data/liveStore";
import { formatMinorUnits } from "@/lib/finance/commission";
import { resolveDigitalCardTheme } from "@/lib/kart/cardThemes";
import { SITE_BASE_URL } from "@/lib/seo/routeRegistry";
import {
  normalizeCustomLinks,
  resolveCreatorSocialLinks,
} from "@/lib/social/creatorSocialLinks";

export const dynamic = "force-dynamic";

function extractHostLabel(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return rawUrl;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const cleanUsername = decodeURIComponent(username || "").trim().toLowerCase();
  const resolved = await resolveLiveCreatorByUsername(cleanUsername);

  if (resolved.type === "NOT_FOUND") {
    return {
      title: "Dijital Kartvizit Bulunamadı | InfluNex",
      robots: { index: false, follow: false },
    };
  }

  if (resolved.type === "REDIRECT_301") {
    const canonical = `${SITE_BASE_URL}/tr/influencer/${encodeURIComponent(resolved.destinationUsername)}`;
    return {
      title: `@${resolved.destinationUsername} — Dijital Kartvizit | InfluNex`,
      alternates: { canonical },
      robots: { index: false, follow: true },
    };
  }

  const creator = resolved.profile;
  const canonical = `${SITE_BASE_URL}/tr/influencer/${encodeURIComponent(creator.username)}`;
  return {
    title: `${creator.displayName} (@${creator.username}) — Dijital Kartvizit | InfluNex`,
    description:
      creator.headlineTr ||
      `${creator.displayName} (@${creator.username}) sosyal medya linkleri, medya kiti ve iş birliği paketleri.`,
    alternates: { canonical },
    robots: { index: false, follow: true },
  };
}

export default async function CreatorDigitalCardPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const cleanUsername = decodeURIComponent(username || "").trim().toLowerCase();
  if (!cleanUsername) {
    notFound();
  }

  const resolved = await resolveLiveCreatorByUsername(cleanUsername);
  if (resolved.type === "REDIRECT_301") {
    permanentRedirect(`/kart/${encodeURIComponent(resolved.destinationUsername)}`);
  }
  if (resolved.type !== "FOUND") {
    notFound();
  }

  const creator = resolved.profile;
  const services = (await getLiveCreatorServices(creator.id))
    .filter((srv) => srv.isActive !== false)
    .sort((a, b) => a.priceMinorUnits - b.priceMinorUnits);

  const theme = resolveDigitalCardTheme(creator.cardTheme);
  const socialLinks = resolveCreatorSocialLinks(creator);
  const customLinks = normalizeCustomLinks(creator.customLinks);

  const encodedUsername = encodeURIComponent(creator.username);
  const cardUrl = `${SITE_BASE_URL}/kart/${encodedUsername}`;
  const fullProfilePath = `/tr/influencer/${encodedUsername}`;
  const offerHref = `/tr/reklamveren/panel?action=order&creator=${encodedUsername}`;
  const vcardHref = `/api/vcard/${encodedUsername}`;
  const qrImageSrc = `/api/qr/${encodedUsername}?size=360`;
  const qrDownloadHref = `/api/qr/${encodedUsername}?size=720&download=1`;
  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(
    `${creator.displayName} (@${creator.username}) — InfluNex Dijital Kartvizit ve İş Birliği Linkleri:\n${cardUrl}`
  )}`;

  const cheapestPriceMinor =
    services[0]?.priceMinorUnits ?? creator.startingPriceMinorUnits;

  return (
    <main className={`min-h-screen px-4 py-8 sm:py-12 ${theme.pageBgClass}`}>
      <div className="mx-auto max-w-xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <Link
            href="/tr"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-extrabold text-slate-900 shadow-2xs transition hover:border-indigo-300"
          >
            <Sparkles size={13} className="text-indigo-600" aria-hidden="true" />
            InfluNex Kartvizit
          </Link>
          <Link
            href={fullProfilePath}
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 hover:text-indigo-700"
          >
            Tam Profili Gör
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <article
          className={`overflow-hidden rounded-3xl border bg-white shadow-xl ${theme.cardBorderClass}`}
        >
          {/* Card Header */}
          <header className={`p-6 sm:p-8 ${theme.headerBgClass}`}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <CreatorAvatar
                src={creator.avatarUrl}
                alt={creator.displayName}
                displayName={creator.displayName}
                width={88}
                height={88}
                priority
                className="h-22 w-22 shrink-0 rounded-2xl border-2 border-white/25 object-cover shadow-md"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1
                    className={`text-2xl font-black tracking-tight ${theme.headerTitleClass}`}
                  >
                    {creator.displayName}
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200 ring-1 ring-emerald-400/30">
                    <CheckCircle2 size={12} aria-hidden="true" />
                    Onaylı Üretici
                  </span>
                  {creator.isInfluencerLeader ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 ring-1 ring-amber-300/30">
                      👑 {creator.leaderTitleTr || "Lider"}
                    </span>
                  ) : null}
                </div>
                <p
                  className={`mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold ${theme.headerSubClass}`}
                >
                  <span>@{creator.username}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={12} aria-hidden="true" />
                    {creator.cityNameTr}, Türkiye
                  </span>
                  <span>•</span>
                  <span>{PLATFORM_LABELS[creator.primaryPlatform].nameTr}</span>
                </p>
                {creator.headlineTr ? (
                  <p
                    className={`mt-2 text-xs font-semibold leading-5 ${theme.headerMetaClass}`}
                  >
                    {creator.headlineTr}
                  </p>
                ) : null}
              </div>
            </div>

            {creator.bioTr ? (
              <p
                className={`mt-4 text-xs leading-relaxed sm:text-sm ${theme.headerBioClass}`}
              >
                {creator.bioTr}
              </p>
            ) : null}

            {/* Verified Metric Pills */}
            <div className="mt-5 flex flex-wrap gap-2">
              {creator.totalFollowers > 0 ? (
                <span
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${theme.factPillClass}`}
                >
                  {creator.totalFollowers.toLocaleString("tr-TR")} Takipçi
                </span>
              ) : null}
              {creator.averageViews > 0 ? (
                <span
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${theme.factPillClass}`}
                >
                  {creator.averageViews.toLocaleString("tr-TR")} Ort. İzlenme
                </span>
              ) : null}
              {creator.averageEngagementRate > 0 ? (
                <span
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${theme.factPillClass}`}
                >
                  %{creator.averageEngagementRate} Etkileşim
                </span>
              ) : null}
              {cheapestPriceMinor > 0 ? (
                <span
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${theme.factPillClass}`}
                >
                  {formatMinorUnits(cheapestPriceMinor)} Başlangıç
                </span>
              ) : null}
            </div>
          </header>

          {/* Body */}
          <div className="space-y-6 p-5 sm:p-7">
            {/* Primary Action Buttons */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <a
                href={vcardHref}
                className={`inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-extrabold shadow-sm transition ${theme.primaryCtaClass}`}
              >
                <UserPlus size={16} aria-hidden="true" />
                Rehbere Ekle (.vcf)
              </a>
              <Link
                href={offerHref}
                rel="nofollow"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm font-extrabold text-slate-900 shadow-2xs transition hover:border-indigo-400 hover:bg-slate-50"
              >
                <Briefcase size={16} className="text-indigo-600" aria-hidden="true" />
                İş Birliği Başlat
              </Link>
            </div>

            {/* Custom Bio Links (Linktree-style featured links) */}
            {customLinks.length > 0 ? (
              <section aria-labelledby="custom-links-heading">
                <h2
                  id="custom-links-heading"
                  className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500"
                >
                  <Link2 size={13} aria-hidden="true" />
                  Öne Çıkan Bağlantılar ({customLinks.length})
                </h2>
                <div className="space-y-2">
                  {customLinks.map((item) => (
                    <a
                      key={item.id}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 shadow-2xs transition ${theme.featuredLinkClass}`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold">
                          {item.label}
                        </p>
                        <p className="truncate text-[11px] font-medium text-slate-500">
                          {extractHostLabel(item.url)}
                        </p>
                      </div>
                      <ExternalLink
                        size={15}
                        className="shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                    </a>
                  ))}
                </div>
              </section>
            ) : null}

            {/* Social Channels */}
            {socialLinks.length > 0 ? (
              <section aria-labelledby="social-channels-heading">
                <h2
                  id="social-channels-heading"
                  className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500"
                >
                  <Globe size={13} aria-hidden="true" />
                  Sosyal Medya &amp; Web Kanalları
                </h2>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {socialLinks.map((social) => (
                    <a
                      key={social.platform}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 transition hover:border-indigo-300 hover:bg-white"
                    >
                      <div className="min-w-0">
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${theme.linkBadgeClass}`}
                        >
                          {social.label}
                        </span>
                        <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                          {social.handle || extractHostLabel(social.url)}
                        </p>
                      </div>
                      <ArrowUpRight
                        size={16}
                        className="shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                    </a>
                  ))}
                </div>
              </section>
            ) : null}

            {/* Active Creator Packages */}
            {services.length > 0 ? (
              <section aria-labelledby="packages-heading">
                <div className="mb-2.5 flex items-center justify-between">
                  <h2
                    id="packages-heading"
                    className="text-xs font-extrabold uppercase tracking-wider text-slate-500"
                  >
                    Aktif İş Birliği Paketleri ({services.length})
                  </h2>
                  <Link
                    href={fullProfilePath}
                    className="text-xs font-bold text-indigo-700 hover:underline"
                  >
                    Tüm Detaylar ↗
                  </Link>
                </div>
                <div className="space-y-2">
                  {services.slice(0, 4).map((srv) => (
                    <Link
                      key={srv.id}
                      href={offerHref}
                      rel="nofollow"
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 transition hover:border-indigo-300 hover:bg-indigo-50/30"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {srv.titleTr}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {PLATFORM_LABELS[srv.platform].nameTr} • {srv.deliveryDays} Gün
                          Teslim
                        </p>
                      </div>
                      <span className="shrink-0 rounded-xl bg-slate-900 px-3 py-1 text-xs font-black text-white">
                        {formatMinorUnits(srv.priceMinorUnits)}
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            {/* QR Code & Share Box */}
            <section
              aria-labelledby="qr-share-heading"
              className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
            >
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                <div className="shrink-0 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs">
                  <img
                    src={qrImageSrc}
                    alt={`@${creator.username} Dijital Kartvizit QR Kodu`}
                    width={124}
                    height={124}
                    className="h-31 w-31"
                  />
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <h2
                    id="qr-share-heading"
                    className="inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-900"
                  >
                    <QrCode
                      size={15}
                      className="text-indigo-600"
                      aria-hidden="true"
                    />
                    QR Kod ile Paylaş
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    Biyografinize, WhatsApp imzanıza veya sunumlarınıza ekleyin;
                    markalar kamerayla okutup tüm linklerinize ulaşsın.
                  </p>
                  <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                    <CopyTextButton
                      text={cardUrl}
                      label="Kartvizit Linkini Kopyala"
                      copiedLabel="Link Kopyalandı ✓"
                    />
                    <a
                      href={whatsappShareHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                    >
                      <Share2 size={13} aria-hidden="true" />
                      WhatsApp
                    </a>
                    <a
                      href={qrDownloadHref}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      <Download size={13} aria-hidden="true" />
                      QR İndir
                    </a>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </article>

        <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-slate-500">
          <span>InfluNex Güvencesiyle • %85 Net Üretici Payı</span>
          <Link
            href="/tr/kayit?rol=creator"
            className="font-bold text-indigo-700 hover:underline"
          >
            Ücretsiz Kartvizitini Oluştur →
          </Link>
        </footer>
      </div>
    </main>
  );
}
