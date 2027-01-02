"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  FileText,
  Globe,
  Link2,
  PlayCircle,
  PlusCircle,
  QrCode,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { buildInitialsAvatarDataUri } from "@/lib/avatar";
import {
  DIGITAL_CARD_THEME_LIST,
  resolveDigitalCardThemeKey,
} from "@/lib/kart/cardThemes";
import {
  MAX_CUSTOM_LINKS,
} from "@/lib/social/creatorSocialLinks";
import { sanitizeLiveUsernameInput } from "@/lib/text/turkishSlug";
import {
  INITIAL_CATEGORY_OPTIONS as INITIAL_CATEGORIES,
  INITIAL_CITY_OPTIONS as INITIAL_CITIES,
} from "@/lib/data/catalogOptions";
import { PortfolioVideoCard } from "@/components/PortfolioVideoCard";
import { TlAmountInput } from "@/components/TlAmountInput";
import { formatMinorUnits } from "@/lib/finance/commission";
import { getInfluNexAuth } from "@/lib/firebase/authClient";
import {
  isDirectPortfolioVideoUrl,
  MAX_PORTFOLIO_ITEMS,
  MAX_PORTFOLIO_VIDEO_BYTES,
  resolvePortfolioThumbnail,
} from "@/lib/social/portfolioUtils";
import { BrandOffersPanel } from "./BrandOffersPanel";
import { OrderCommunicationBox } from "./OrderCommunicationBox";
import { SocialVerifyBox } from "./SocialVerifyBox";
import {
  CAMPAIGN_TYPE_LABELS,
  type CreatorCustomLink,
  type CreatorPortfolioItem,
  type DigitalCardThemeKey,
  type OrderStatus,
  type SupportedPlatform,
} from "@/lib/types/domain";
import {
  type CreatorPayoutSummary,
  type RealCampaignItem,
  type RealCreatorServiceItem,
  type RealLedgerOrder,
  type RealProposalItem,
  safeCommissionBreakdown,
} from "./dashboardTypes";

export interface CreatorProfileDraft {
  displayName: string;
  username: string;
  city: string;
  category: string;
  platform: RealCreatorServiceItem["platform"];
  followers: number;
  averageViews?: number;
  socialUrl: string;
  tiktokUrl?: string;
  youtubeUrl?: string;
  xUrl?: string;
  linkedinUrl?: string;
  websiteUrl?: string;
  customLinks?: CreatorCustomLink[];
  cardTheme?: DigitalCardThemeKey;
  phone?: string;
  bio: string;
  avatarUrl?: string;
  portfolio?: CreatorPortfolioItem[];
  socialVerified?: boolean;
  isPublished: boolean;
}

interface CreatorStudioViewProps {
  locale: string;
  activeTab: string;
  isAdminPreview: boolean;
  creatorProfile: CreatorProfileDraft;
  setCreatorProfile: (next: CreatorProfileDraft) => void;
  profileSaving: boolean;
  profileNotice: string;
  profileError: string;
  onSaveProfile: (e: React.FormEvent) => void;
  ledgerOrders: RealLedgerOrder[];
  creatorServices: RealCreatorServiceItem[];
  completedCreatorPayoutMinor: number;
  paidEscrowCreatorMinor: number;
  newPkgTitle: string;
  setNewPkgTitle: (v: string) => void;
  newPkgPlatform: RealCreatorServiceItem["platform"];
  setNewPkgPlatform: (v: RealCreatorServiceItem["platform"]) => void;
  newPkgPriceTl: number;
  setNewPkgPriceTl: (v: number) => void;
  newPkgDeliveryDays: number;
  setNewPkgDeliveryDays: (v: number) => void;
  newPkgRevisions: number;
  setNewPkgRevisions: (v: number) => void;
  newPkgUsage: string;
  setNewPkgUsage: (v: string) => void;
  packageError: string;
  selectedOrderCodeForDelivery: string;
  setSelectedOrderCodeForDelivery: (v: string) => void;
  creatorPublishUrl: string;
  setCreatorPublishUrl: (v: string) => void;
  creatorDeliveryMsg: string;
  onAddPackage: (e: React.FormEvent) => void;
  onDeletePackage: (id: string) => void;
  onDeliverySubmit: (e: React.FormEvent) => void;
  onOrderTransition: (
    order: RealLedgerOrder,
    targetStatus: OrderStatus,
    reason: string,
    extra?: Record<string, unknown>
  ) => Promise<void>;
  onOpenOrderContract: (order: RealLedgerOrder) => Promise<void>;
  openCampaigns: RealCampaignItem[];
  ownProposals: RealProposalItem[];
  selectedCampaignId: string;
  setSelectedCampaignId: (v: string) => void;
  proposalPriceTl: number;
  setProposalPriceTl: (v: number) => void;
  proposalDays: number;
  setProposalDays: (v: number) => void;
  proposalPitch: string;
  setProposalPitch: (v: string) => void;
  proposalBusy: boolean;
  proposalNotice: string;
  proposalError: string;
  onSubmitProposal: (e: React.FormEvent) => void;
  payoutInfo: CreatorPayoutSummary;
  setPayoutInfo: (next: CreatorPayoutSummary) => void;
  payoutSaving: boolean;
  payoutNotice: string;
  payoutError: string;
  onSavePayoutInfo: (e: React.FormEvent) => void;
  onRefreshWorkspace?: () => void;
}

export function CreatorStudioView(props: CreatorStudioViewProps) {
  const [draftUrls, setDraftUrls] = useState<Record<string, string>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [liveUrls, setLiveUrls] = useState<Record<string, string>>({});
  const [disclosureChecks, setDisclosureChecks] = useState<Record<string, boolean>>({});
  const [orderBusyCode, setOrderBusyCode] = useState("");
  const [pfTitle, setPfTitle] = useState("");
  const [pfPlatform, setPfPlatform] = useState<SupportedPlatform>("INSTAGRAM");
  const [pfFormat, setPfFormat] = useState<CreatorPortfolioItem["format"]>("REEL");
  const [pfUrl, setPfUrl] = useState("");
  const [pfErr, setPfErr] = useState("");
  const [pfNotice, setPfNotice] = useState("");
  const [avatarNotice, setAvatarNotice] = useState("");
  const [pfUploading, setPfUploading] = useState(false);
  const [cardCopied, setCardCopied] = useState(false);
  const [customLinkLabel, setCustomLinkLabel] = useState("");
  const [customLinkUrl, setCustomLinkUrl] = useState("");
  const [customLinkErr, setCustomLinkErr] = useState("");

  const portfolioList = props.creatorProfile.portfolio || [];
  const customLinksList = props.creatorProfile.customLinks || [];
  const activeCardTheme =
    resolveDigitalCardThemeKey(props.creatorProfile.cardTheme) || "slate";
  const hasRealAvatar = Boolean(
    props.creatorProfile.avatarUrl &&
      props.creatorProfile.avatarUrl.trim() &&
      !props.creatorProfile.avatarUrl.startsWith("data:image/svg+xml")
  );
  const hasActivePackage = props.creatorServices.length > 0;
  const hasPayoutIban = Boolean(props.payoutInfo.iban?.trim());
  const hasPortfolioSample = portfolioList.length > 0;
  const completedChecksCount =
    (hasRealAvatar ? 1 : 0) +
    (hasActivePackage ? 1 : 0) +
    (hasPayoutIban ? 1 : 0) +
    (hasPortfolioSample ? 1 : 0);

  function handleAddPortfolioDraft() {
    setPfErr("");
    setPfNotice("");
    const cleanTitle = pfTitle.trim();
    const cleanUrl = pfUrl.trim();
    if (cleanTitle.length < 2) {
      setPfErr("Örnek çalışma başlığı en az 2 karakter olmalıdır.");
      return;
    }
    if (!/^https:\/\/.+\..+/i.test(cleanUrl)) {
      setPfErr("Lütfen https:// ile başlayan geçerli bir video/içerik linki girin.");
      return;
    }
    if (portfolioList.length >= MAX_PORTFOLIO_ITEMS) {
      setPfErr(`En fazla ${MAX_PORTFOLIO_ITEMS} video / örnek çalışma ekleyebilirsiniz.`);
      return;
    }
    const nextItem: CreatorPortfolioItem = {
      id: `pf_${Date.now()}`,
      title: cleanTitle.slice(0, 100),
      platform: pfPlatform,
      format: pfFormat,
      contentUrl: cleanUrl,
      thumbnailUrl: resolvePortfolioThumbnail(
        pfPlatform,
        pfFormat,
        cleanTitle,
        cleanUrl
      ),
      brandCategorySlug: "genel",
    };
    props.setCreatorProfile({
      ...props.creatorProfile,
      portfolio: [...portfolioList, nextItem],
    });
    setPfTitle("");
    setPfUrl("");
    setPfNotice("Portfolyo örneği eklendi — kalıcı olması için Profili Güncelle / Kaydet butonuna tıklayın.");
  }

  async function handleCopyCardUrl(shareUrl: string) {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCardCopied(true);
      window.setTimeout(() => setCardCopied(false), 2000);
    } catch {
      // Clipboard write unavailable in restricted contexts.
    }
  }

  function handleAddCustomLink() {
    setCustomLinkErr("");
    const cleanLabel = customLinkLabel.trim();
    const cleanUrl = customLinkUrl.trim();
    if (cleanLabel.length < 1 || cleanLabel.length > 60) {
      setCustomLinkErr("Bağlantı başlığı 1-60 karakter arasında olmalıdır.");
      return;
    }
    if (!/^https?:\/\/.+\..+/i.test(cleanUrl)) {
      setCustomLinkErr("Lütfen https:// ile başlayan geçerli bir bağlantı adresi girin.");
      return;
    }
    if (customLinksList.length >= MAX_CUSTOM_LINKS) {
      setCustomLinkErr(`En fazla ${MAX_CUSTOM_LINKS} özel bağlantı ekleyebilirsiniz.`);
      return;
    }
    const nextItem: CreatorCustomLink = {
      id: `lnk_${Date.now()}_${customLinksList.length}`,
      label: cleanLabel,
      url: cleanUrl,
    };
    props.setCreatorProfile({
      ...props.creatorProfile,
      customLinks: [...customLinksList, nextItem],
    });
    setCustomLinkLabel("");
    setCustomLinkUrl("");
  }

  function handleRemoveCustomLink(linkId: string) {
    props.setCreatorProfile({
      ...props.creatorProfile,
      customLinks: customLinksList.filter((item) => item.id !== linkId),
    });
  }

  async function handlePortfolioVideoFilesSelected(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const fileList = Array.from(e.target.files || []);
    e.target.value = "";
    if (fileList.length === 0) return;

    setPfErr("");
    setPfNotice("");

    const remainingSlots = MAX_PORTFOLIO_ITEMS - portfolioList.length;
    if (remainingSlots <= 0) {
      setPfErr(
        `Sayfanıza en fazla ${MAX_PORTFOLIO_ITEMS} video ekleyebilirsiniz. Yeni eklemek için mevcutlardan birini kaldırın.`
      );
      return;
    }

    const activeUser = getInfluNexAuth().currentUser;
    if (!activeUser) {
      setPfErr("Video yüklemek için lütfen hesabınızla giriş yapın.");
      return;
    }

    const toUpload = fileList.slice(0, remainingSlots);
    const oversized = toUpload.find((f) => f.size > MAX_PORTFOLIO_VIDEO_BYTES);
    if (oversized) {
      setPfErr(
        `"${oversized.name}" 25 MB sınırını aşıyor. Lütfen 25 MB altında MP4, MOV veya WebM seçin.`
      );
      return;
    }

    setPfUploading(true);
    try {
      const idToken = await activeUser.getIdToken();
      const uploadedItems: CreatorPortfolioItem[] = [];
      for (let i = 0; i < toUpload.length; i++) {
        const file = toUpload[i]!;
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/v1/creators/me/portfolio-video", {
          method: "POST",
          headers: { Authorization: `Bearer ${idToken}` },
          body: form,
        });
        const data = (await res.json().catch(() => ({}))) as {
          contentUrl?: string;
          error?: string;
        };
        if (!res.ok || !data.contentUrl) {
          setPfErr(
            data.error || `"${file.name}" yüklenirken hata oluştu.`
          );
          break;
        }
        const baseName = file.name
          .replace(/\.[^.]+$/, "")
          .replace(/[_-]+/g, " ")
          .trim();
        const title =
          (pfTitle.trim() && toUpload.length === 1
            ? pfTitle.trim()
            : baseName || `Örnek Video ${portfolioList.length + uploadedItems.length + 1}`
          ).slice(0, 100);
        uploadedItems.push({
          id: `pf_vid_${Date.now()}_${i}`,
          title,
          platform: pfPlatform,
          format: pfFormat,
          contentUrl: data.contentUrl,
          thumbnailUrl: resolvePortfolioThumbnail(
            pfPlatform,
            pfFormat,
            title,
            data.contentUrl
          ),
          brandCategorySlug: "genel",
        });
      }

      if (uploadedItems.length > 0) {
        props.setCreatorProfile({
          ...props.creatorProfile,
          portfolio: [...portfolioList, ...uploadedItems],
        });
        if (toUpload.length === 1) setPfTitle("");
        setPfNotice(
          `${uploadedItems.length} video bulut depolamaya yüklendi! Yayınlamak için "Profili Güncelle / Kaydet" butonuna tıklayın.`
        );
      }
    } catch {
      setPfErr("Video yüklenirken bağlantı hatası oluştu.");
    } finally {
      setPfUploading(false);
    }
  }

  function handleRemovePortfolioDraft(id: string) {
    props.setCreatorProfile({
      ...props.creatorProfile,
      portfolio: portfolioList.filter((item) => item.id !== id),
    });
  }

  async function runCreatorOrderStep(
    order: RealLedgerOrder,
    targetStatus: OrderStatus,
    reason: string,
    extra?: Record<string, unknown>
  ) {
    setOrderBusyCode(order.orderCode);
    try {
      await props.onOrderTransition(order, targetStatus, reason, extra);
    } finally {
      setOrderBusyCode("");
    }
  }

  const displayName = props.isAdminPreview
    ? "Gül Koç"
    : props.creatorProfile.displayName || "Kurucu İçerik Üreticisi";
  const cleanHandle = props.isAdminPreview
    ? "guldkoc"
    : props.creatorProfile.username.replace(/^@/, "").trim();
  const displayFollowers = props.isAdminPreview
    ? 10398
    : props.creatorProfile.followers;
  const hasLiveProfile = props.isAdminPreview || (props.creatorProfile.isPublished && cleanHandle.length >= 3);
  const avatarPreview =
    props.creatorProfile.avatarUrl && props.creatorProfile.avatarUrl.trim()
      ? props.creatorProfile.avatarUrl
      : buildInitialsAvatarDataUri(displayName);

  function handleAvatarFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setAvatarNotice("Lütfen JPEG, PNG veya WebP formatında bir görsel seçin.");
      return;
    }
    setAvatarNotice("");
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 180;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        let dataUrl = canvas.toDataURL("image/jpeg", 0.84);
        if (dataUrl.length > 180_000) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.68);
        }
        props.setCreatorProfile({
          ...props.creatorProfile,
          avatarUrl: dataUrl,
        });
        setAvatarNotice(
          "Yeni profil fotoğrafı seçildi — kalıcı olması için Profili Güncelle butonuna tıklayın."
        );
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  }

  return (
    <>
      <div className="rounded-3xl border border-emerald-200 bg-gradient-to-r from-emerald-950 via-teal-950 to-slate-950 p-6 text-white shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-bold text-emerald-300">
              {props.isAdminPreview ? <Crown size={14} /> : <Sparkles size={14} />}
              {displayName}
              {cleanHandle ? ` (@${cleanHandle})` : ""} • %85 Net Üretici Payı
            </span>
            <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
              Influencer &amp; UGC Üretici Paneli
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-emerald-100">
              Kurucu profilinizi yayınlayın, hizmet paketlerinizi kendi
              fiyatlarınızla tanımlayın ve markalardan gelen siparişleri
              yönetin.
            </p>
          </div>
          {hasLiveProfile ? (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/${props.locale}/influencer/${cleanHandle}`}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-black text-slate-950 shadow-sm hover:bg-emerald-50"
              >
                <Globe size={15} />
                Canlı Profilim (@{cleanHandle}) ↗
              </Link>
              <Link
                href={`/kart/${encodeURIComponent(cleanHandle)}`}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-300/60 bg-emerald-500/20 px-4 py-2.5 text-xs font-black text-white shadow-sm hover:bg-emerald-500/30"
              >
                <QrCode size={15} />
                Dijital Kartvizit ↗
              </Link>
            </div>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-200">
              Aşağıdan profilini kaydet, anında yayına al
            </span>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-emerald-200">
              Tamamlanan İş Kazancı (%85)
            </span>
            <p className="mt-1 text-2xl font-black text-emerald-300">
              {formatMinorUnits(props.completedCreatorPayoutMinor)}
            </p>
            <span className="text-[11px] text-slate-300">
              {
                props.ledgerOrders.filter(
                  (o) =>
                    o.state === "COMPLETED" || o.state === "PAYOUT_COMPLETED"
                ).length
              }{" "}
              Tamamlanan Sipariş
            </span>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-cyan-200">
              Bloke Güvencedeki Hakediş
            </span>
            <p className="mt-1 text-2xl font-black text-white">
              {formatMinorUnits(props.paidEscrowCreatorMinor)}
            </p>
            <span className="text-[11px] text-cyan-300">
              {props.ledgerOrders.filter((o) => o.state === "PAID").length} Aktif
              Sipariş
            </span>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-amber-200">
              Aktif Hizmet Paketim
            </span>
            <p className="mt-1 text-2xl font-black text-white">
              {props.creatorServices.length} Paket
            </p>
            <span className="text-[11px] text-slate-300">
              Canlı Vitrinde Yayında
            </span>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="text-[11px] font-semibold text-indigo-200">
              Kayıtlı Takipçi / Abone
            </span>
            <p className="mt-1 text-2xl font-black text-white">
              {displayFollowers > 0
                ? displayFollowers.toLocaleString("tr-TR")
                : "Henüz girilmedi"}
            </p>
            <span className="text-[11px] text-emerald-300">
              {props.isAdminPreview
                ? "@guldkoc • %5.80 Etkileşim"
                : `${props.creatorProfile.city} • ${props.creatorProfile.platform}`}
            </span>
          </div>
        </div>
      </div>

      {!props.isAdminPreview && props.activeTab === "overview" && (
        <div className="rounded-3xl border border-indigo-200 bg-white p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Kurucu Vitrin Profilim
              </span>
              <h2 className="mt-1 text-lg font-black text-slate-950">
                {props.creatorProfile.isPublished
                  ? "Canlı Yayıncı Profilini Güncelle"
                  : "Profilini Tamamla ve InfluNex Vitrinde Yayınla"}
              </h2>
            </div>
            {hasLiveProfile ? (
              <Link
                href={`/${props.locale}/influencer/${cleanHandle}`}
                className="text-xs font-bold text-indigo-700 underline hover:text-indigo-900"
              >
                influnex.com.tr/{props.locale}/influencer/{cleanHandle} ↗
              </Link>
            ) : null}
          </div>

          {!hasActivePackage || !hasPayoutIban ? (
            <div className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-950">
              <strong className="font-bold">İş alabilmek için eksikler var:</strong>{" "}
              {!hasActivePackage
                ? "Markalar yalnızca sizin yazdığınız paket fiyatından sipariş verebilir; henüz aktif paket fiyatı yok. "
                : ""}
              {!hasPayoutIban
                ? "İş tamamlanınca %85 hakediş, kaydettiğiniz IBAN'a ödenir. IBAN eklemeden ödeme kuyruğu kapanmaz."
                : ""}
            </div>
          ) : null}

          {!props.creatorProfile.isPublished ? (
            <div className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-950">
              <strong className="font-bold">Profiliniz henüz taslak durumunda:</strong>{" "}
              Vitrininizin açılması ve markalardan teklif alabilmeniz için lütfen
              aşağıdan gerçek <strong>Şehir</strong>, <strong>Ana Kategori</strong>{" "}
              ve sosyal hesap bilgilerinizi kontrol edip{" "}
              <strong>Profili Kaydet &amp; Yayınla</strong> butonuna tıklayın.
            </div>
          ) : null}

          <div className="mt-3 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-emerald-50 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 font-black text-slate-950">
                  <QrCode size={15} className="text-indigo-600" />
                  Dijital Kartvizit &amp; Çoklu Link Vitrini
                </p>
                <p className="mt-0.5 text-[11px] leading-5 text-slate-600">
                  Instagram, TikTok, YouTube ve özel koleksiyon linklerinizi tek kartvizitte toplayın;{" "}
                  <strong>/kart/{cleanHandle || "kullaniciadin"}</strong> adresini sosyal medya biyografinize ekleyin.
                </p>
              </div>
              {hasLiveProfile ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyCardUrl(
                        `https://www.influnex.com.tr/kart/${cleanHandle}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold text-slate-800 hover:bg-slate-50"
                  >
                    {cardCopied ? (
                      <>
                        <Check size={13} className="text-emerald-600" />
                        Kartvizit Linki Kopyalandı
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        Kartvizit Linkini Kopyala
                      </>
                    )}
                  </button>
                  <Link
                    href={`/kart/${encodeURIComponent(cleanHandle)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 font-bold text-white hover:bg-indigo-700"
                  >
                    <QrCode size={13} />
                    Kartviziti Aç ↗
                  </Link>
                  <a
                    href={`/api/qr/${encodeURIComponent(cleanHandle)}?size=720&download=1`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 font-bold text-indigo-900 hover:bg-indigo-100"
                  >
                    QR İndir (SVG)
                  </a>
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
            <span className="font-bold text-slate-800">
              Vitrin Önceliği ({completedChecksCount}/4)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                  hasRealAvatar
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                <CheckCircle2 size={12} />
                Fotoğraf {hasRealAvatar ? "✓" : "Eksik"}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                  hasActivePackage
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                <CheckCircle2 size={12} />
                Paket Fiyatı {hasActivePackage ? "✓" : "Eksik"}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                  hasPayoutIban
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                <CheckCircle2 size={12} />
                Hakediş IBAN {hasPayoutIban ? "✓" : "Eksik"}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                  hasPortfolioSample
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                <CheckCircle2 size={12} />
                Örnek Video {hasPortfolioSample ? "✓" : "Önerilir"}
              </span>
            </div>
          </div>

          <form
            onSubmit={props.onSaveProfile}
            className="mt-4 grid grid-cols-1 gap-3.5 text-xs sm:grid-cols-3"
          >
            <div className="flex flex-wrap items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 sm:col-span-3">
              <img
                src={avatarPreview}
                alt={displayName}
                width={56}
                height={56}
                className="size-14 rounded-2xl object-cover ring-2 ring-indigo-500/30"
              />
              <div className="flex-1">
                <p className="font-bold text-slate-900">Vitrin Profil Fotoğrafı</p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Google profil fotoğrafınız otomatik kullanılır veya cihazınızdan yeni kare fotoğraf seçebilirsiniz.
                </p>
                {avatarNotice ? (
                  <p className="mt-1 text-[11px] font-semibold text-indigo-700">
                    {avatarNotice}
                  </p>
                ) : null}
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-2xs hover:bg-slate-100">
                <Camera size={14} className="text-indigo-600" />
                Fotoğraf Seç
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarFileChange}
                  className="sr-only"
                />
              </label>
            </div>
            <div>
              <label htmlFor="prof-name" className="block font-bold text-slate-700">
                Ad Soyad / Kanal Adı
              </label>
              <input
                id="prof-name"
                type="text"
                required
                minLength={2}
                value={props.creatorProfile.displayName}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    displayName: e.target.value,
                  })
                }
                placeholder="Örn: Ayşe Demir"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div>
              <label htmlFor="prof-username" className="block font-bold text-slate-700">
                Profil Kullanıcı Adı (URL)
              </label>
              <input
                id="prof-username"
                type="text"
                required
                minLength={3}
                value={props.creatorProfile.username}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    username: sanitizeLiveUsernameInput(e.target.value),
                  })
                }
                placeholder="orn: aysedemir"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div>
              <label htmlFor="prof-platform" className="block font-bold text-slate-700">
                Ana Platform
              </label>
              <select
                id="prof-platform"
                value={props.creatorProfile.platform}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    platform: e.target.value as RealCreatorServiceItem["platform"],
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                <option value="INSTAGRAM">Instagram</option>
                <option value="YOUTUBE">YouTube</option>
                <option value="TIKTOK">TikTok</option>
                <option value="UGC">UGC İçerik Üreticisi</option>
              </select>
            </div>

            <div>
              <label htmlFor="prof-city" className="block font-bold text-slate-700">
                Şehir
              </label>
              <select
                id="prof-city"
                value={props.creatorProfile.city}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    city: e.target.value,
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                {INITIAL_CITIES.map((c) => (
                  <option key={c.slug} value={c.nameTr}>
                    {c.nameTr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prof-category" className="block font-bold text-slate-700">
                Ana Kategori
              </label>
              <select
                id="prof-category"
                value={props.creatorProfile.category}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    category: e.target.value,
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                {INITIAL_CATEGORIES.map((cat) => (
                  <option key={cat.slugTr} value={cat.nameTr}>
                    {cat.nameTr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prof-followers" className="block font-bold text-slate-700">
                Toplam Takipçi / Abone
              </label>
              <input
                id="prof-followers"
                type="number"
                min={0}
                value={props.creatorProfile.followers}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    followers: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                placeholder="Örn: 25000"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div>
              <label htmlFor="prof-avg-views" className="block font-bold text-slate-700">
                Ort. Video / Reels Görüntülenme
              </label>
              <input
                id="prof-avg-views"
                type="number"
                min={0}
                value={props.creatorProfile.averageViews ?? 0}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    averageViews: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                placeholder="Örn: 120000"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="prof-social" className="block font-bold text-slate-700">
                Ana Sosyal Medya Linki
              </label>
              <input
                id="prof-social"
                type="url"
                value={props.creatorProfile.socialUrl}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    socialUrl: e.target.value,
                  })
                }
                placeholder="https://instagram.com/kullaniciadin"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="prof-tiktok" className="block font-bold text-slate-700">
                TikTok Linki (Opsiyonel)
              </label>
              <input
                id="prof-tiktok"
                type="url"
                value={props.creatorProfile.tiktokUrl || ""}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    tiktokUrl: e.target.value,
                  })
                }
                placeholder="https://www.tiktok.com/@kullaniciadin"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="prof-phone" className="block font-bold text-slate-700">
                Telefon Numarası{" "}
                <span className="font-semibold text-emerald-700">
                  (Gizli • Sadece Süperadmin)
                </span>
              </label>
              <input
                id="prof-phone"
                type="tel"
                required={!props.isAdminPreview}
                value={props.creatorProfile.phone || ""}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    phone: e.target.value,
                  })
                }
                placeholder="Örn: 0551 454 94 32"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
              <span className="mt-1 block text-[11px] text-slate-500">
                Kamuya açık vitrinde ve markalara gösterilmez; yalnızca Süperadmin görür.
              </span>
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="prof-youtube" className="block font-bold text-slate-700">
                YouTube Linki (Opsiyonel)
              </label>
              <input
                id="prof-youtube"
                type="url"
                value={props.creatorProfile.youtubeUrl || ""}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    youtubeUrl: e.target.value,
                  })
                }
                placeholder="https://www.youtube.com/@kanalin"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="prof-x" className="block font-bold text-slate-700">
                X (Twitter) Linki (Opsiyonel)
              </label>
              <input
                id="prof-x"
                type="url"
                value={props.creatorProfile.xUrl || ""}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    xUrl: e.target.value,
                  })
                }
                placeholder="https://x.com/kullaniciadin"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="prof-linkedin" className="block font-bold text-slate-700">
                LinkedIn Linki (Opsiyonel)
              </label>
              <input
                id="prof-linkedin"
                type="url"
                value={props.creatorProfile.linkedinUrl || ""}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    linkedinUrl: e.target.value,
                  })
                }
                placeholder="https://www.linkedin.com/in/kullaniciadin"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="prof-website" className="block font-bold text-slate-700">
                Web Sitesi / Blog (Opsiyonel)
              </label>
              <input
                id="prof-website"
                type="url"
                value={props.creatorProfile.websiteUrl || ""}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    websiteUrl: e.target.value,
                  })
                }
                placeholder="https://alanadin.com"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="sm:col-span-2">
              <span className="block font-bold text-slate-700">
                Dijital Kartvizit Teması
              </span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {DIGITAL_CARD_THEME_LIST.map((themeOpt) => {
                  const selected = activeCardTheme === themeOpt.key;
                  return (
                    <button
                      key={themeOpt.key}
                      type="button"
                      onClick={() =>
                        props.setCreatorProfile({
                          ...props.creatorProfile,
                          cardTheme: themeOpt.key,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        selected
                          ? "border-indigo-600 bg-indigo-50 text-indigo-950 ring-1 ring-indigo-500"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span
                        className={`h-3 w-3 rounded-full border ${themeOpt.swatchClass}`}
                        aria-hidden="true"
                      />
                      {themeOpt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="prof-bio" className="block font-bold text-slate-700">
                Kısa Tanıtım &amp; İş Birliği Özeti
              </label>
              <input
                id="prof-bio"
                type="text"
                maxLength={600}
                value={props.creatorProfile.bio}
                onChange={(e) =>
                  props.setCreatorProfile({
                    ...props.creatorProfile,
                    bio: e.target.value,
                  })
                }
                placeholder="Örn: Güzellik, yaşam tarzı ve UGC ürün videoları üretiyorum."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 sm:col-span-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                    <Link2 size={15} className="text-indigo-600" />
                    Öne Çıkan Özel Bağlantılar ({customLinksList.length}/{MAX_CUSTOM_LINKS})
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Trendyol / Shopier koleksiyonu, Medya Kiti, WhatsApp veya Discord davet linkinizi hem profilinize hem de dijital kartvizitinize ekleyin.
                  </p>
                </div>
              </div>

              {customLinksList.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {customLinksList.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900">
                          {item.label}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {item.url}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomLink(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 size={12} />
                        Kaldır
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-6">
                <input
                  type="text"
                  maxLength={60}
                  value={customLinkLabel}
                  onChange={(e) => setCustomLinkLabel(e.target.value)}
                  placeholder="Başlık (Örn: Trendyol Koleksiyonum)"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 sm:col-span-2"
                />
                <input
                  type="url"
                  value={customLinkUrl}
                  onChange={(e) => setCustomLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 sm:col-span-3"
                />
                <button
                  type="button"
                  onClick={handleAddCustomLink}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 font-bold text-white hover:bg-indigo-700 sm:col-span-1"
                >
                  <PlusCircle size={14} />
                  Ekle
                </button>
              </div>
              {customLinkErr ? (
                <p className="mt-1.5 text-[11px] font-semibold text-rose-700">
                  {customLinkErr}
                </p>
              ) : null}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:col-span-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900">
                    Örnek Çalışmalar / Videolar ({portfolioList.length}/{MAX_PORTFOLIO_ITEMS})
                  </p>
                  <p className="text-[11px] text-slate-600">
                    En iyi Reels, TikTok, YouTube linklerinizi ekleyin veya doğrudan{" "}
                    <strong>.mp4 / .mov / .webm</strong> video dosyanızı yükleyin (sayfa başına en fazla{" "}
                    {MAX_PORTFOLIO_ITEMS} adet, video başı maks. 25 MB).
                  </p>
                </div>
                <label
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs hover:bg-indigo-700 ${
                    pfUploading || portfolioList.length >= MAX_PORTFOLIO_ITEMS
                      ? "pointer-events-none opacity-60"
                      : ""
                  }`}
                >
                  <Upload size={14} />
                  {pfUploading ? "Video Yükleniyor..." : "Dosyadan Video Yükle (.mp4)"}
                  <input
                    type="file"
                    multiple
                    accept="video/mp4,video/quicktime,video/webm"
                    disabled={pfUploading || portfolioList.length >= MAX_PORTFOLIO_ITEMS}
                    onChange={(e) => void handlePortfolioVideoFilesSelected(e)}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  value={pfTitle}
                  onChange={(e) => setPfTitle(e.target.value)}
                  placeholder="Başlık (ör: Cilt Serumu UGC Reels)"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 sm:col-span-4"
                />
                <select
                  value={pfPlatform}
                  onChange={(e) =>
                    setPfPlatform(e.target.value as SupportedPlatform)
                  }
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 sm:col-span-2"
                >
                  <option value="INSTAGRAM">Instagram</option>
                  <option value="TIKTOK">TikTok</option>
                  <option value="YOUTUBE">YouTube</option>
                  <option value="UGC">UGC</option>
                </select>
                <select
                  value={pfFormat}
                  onChange={(e) =>
                    setPfFormat(
                      e.target.value as CreatorPortfolioItem["format"]
                    )
                  }
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 sm:col-span-2"
                >
                  <option value="REEL">Reels</option>
                  <option value="SHORT">Short / 9:16</option>
                  <option value="VIDEO">Video</option>
                  <option value="IMAGE">Görsel</option>
                </select>
                <input
                  type="url"
                  value={pfUrl}
                  onChange={(e) => setPfUrl(e.target.value)}
                  placeholder="https://..."
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 sm:col-span-3"
                />
                <button
                  type="button"
                  onClick={handleAddPortfolioDraft}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-3 py-2 font-bold text-white hover:bg-slate-800 sm:col-span-1"
                  title="Portfolyoya Ekle"
                >
                  <PlusCircle size={14} />
                  Ekle
                </button>
              </div>
              {pfErr ? (
                <p className="mt-1.5 text-[11px] font-semibold text-red-700">
                  {pfErr}
                </p>
              ) : null}
              {pfNotice ? (
                <p className="mt-1.5 text-[11px] font-semibold text-emerald-700">
                  ✓ {pfNotice}
                </p>
              ) : null}

              {portfolioList.length > 0 ? (
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {portfolioList.map((item) => {
                    const isVideo = isDirectPortfolioVideoUrl(item.contentUrl);
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5"
                      >
                        {isVideo && item.contentUrl ? (
                          <PortfolioVideoCard
                            src={item.contentUrl}
                            title={item.title}
                            className="h-40 w-full rounded-lg bg-slate-950"
                          />
                        ) : null}
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-bold text-slate-900">
                              {item.title}
                            </p>
                            <p className="truncate text-[10px] text-slate-500">
                              {item.platform} • {item.format}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemovePortfolioDraft(item.id)}
                            className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                            title="Örneği Kaldır"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
              <button
                type="submit"
                disabled={props.profileSaving}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {props.profileSaving
                  ? "Kaydediliyor..."
                  : props.creatorProfile.isPublished
                    ? "Profili Güncelle"
                    : "Profili Kaydet & Vitrinde Yayınla"}
              </button>
              {props.profileNotice ? (
                <span className="font-bold text-emerald-700">
                  ✓ {props.profileNotice}
                </span>
              ) : null}
              {props.profileError ? (
                <span role="alert" className="font-bold text-red-700">
                  {props.profileError}
                </span>
              ) : null}
            </div>
          </form>

          <SocialVerifyBox
            creatorProfile={props.creatorProfile}
            setCreatorProfile={props.setCreatorProfile}
            isAdminPreview={props.isAdminPreview}
          />
        </div>
      )}

      {(props.activeTab === "overview" || props.activeTab === "packages") && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-7">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Vitrin Hizmet Paketlerim
            </span>
            <h2 className="mt-1 text-lg font-black text-slate-950">
              Aktif Influencer &amp; UGC Paketlerim ({props.creatorServices.length})
            </h2>
            {props.creatorServices.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-xs text-slate-600">
                Henüz bir hizmet paketi oluşturmadınız. Sağdaki formdan ilk
                Reels, Story, YouTube veya UGC paketinizi ekleyerek markalardan
                doğrudan teklif almaya başlayabilirsiniz.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {props.creatorServices.map((srv) => {
                  const b = safeCommissionBreakdown(srv.priceTl * 100);
                  return (
                    <div
                      key={srv.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-900">
                            {srv.platform}
                          </span>
                          <h3 className="mt-1.5 text-sm font-black text-slate-950">
                            {srv.title}
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-600">
                            Teslim: {srv.deliveryDays} Gün • {srv.revisions}{" "}
                            Revizyon • {srv.usageScope}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="block text-[11px] text-slate-500">
                            Marka Ödemesi
                          </span>
                          <strong className="text-base font-black text-slate-950">
                            {formatMinorUnits(b.grossAmountMinorUnits)}
                          </strong>
                          <span className="mt-0.5 block text-xs font-extrabold text-emerald-700">
                            Senin %85 Kazancın:{" "}
                            {formatMinorUnits(b.creatorNetPayoutMinorUnits)}
                          </span>
                          <button
                            type="button"
                            onClick={() => props.onDeletePackage(srv.id)}
                            className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-red-800"
                          >
                            <Trash2 size={12} />
                            Paketi Sil
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-2xs lg:col-span-5">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Yeni Paket Ekle
            </span>
            <h2 className="mt-1 text-lg font-black text-slate-950">
              Hizmet Paketi &amp; %85 Kazanç Hesaplayıcı
            </h2>
            <form
              onSubmit={props.onAddPackage}
              className="mt-4 space-y-3 text-xs"
            >
              <div>
                <label
                  htmlFor="pkg-title"
                  className="block font-bold text-slate-700"
                >
                  Paket Başlığı
                </label>
                <input
                  id="pkg-title"
                  type="text"
                  required
                  value={props.newPkgTitle}
                  onChange={(e) => props.setNewPkgTitle(e.target.value)}
                  placeholder="Örn: 1 Adet 60 sn Instagram Reels + 2 Story"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="pkg-plat"
                    className="block font-bold text-slate-700"
                  >
                    Kanal
                  </label>
                  <select
                    id="pkg-plat"
                    value={props.newPkgPlatform}
                    onChange={(e) =>
                      props.setNewPkgPlatform(
                        e.target.value as RealCreatorServiceItem["platform"]
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                  >
                    <option value="INSTAGRAM">Instagram</option>
                    <option value="TIKTOK">TikTok</option>
                    <option value="YOUTUBE">YouTube</option>
                    <option value="UGC">UGC Video</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="pkg-price"
                    className="block font-bold text-slate-700"
                  >
                    Paket Fiyatı (TL)
                  </label>
                  <TlAmountInput
                    id="pkg-price"
                    name="pkgPrice"
                    required
                    placeholder="Örn: 2500 veya 2.500"
                    value={props.newPkgPriceTl}
                    onChange={props.setNewPkgPriceTl}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                  <span className="mt-1 block text-[11px] text-slate-500">
                    2500 veya 2.500 yazabilirsiniz.
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="pkg-days"
                    className="block font-bold text-slate-700"
                  >
                    Teslim Süresi (Gün)
                  </label>
                  <input
                    id="pkg-days"
                    type="number"
                    min={1}
                    max={30}
                    value={props.newPkgDeliveryDays}
                    onChange={(e) =>
                      props.setNewPkgDeliveryDays(Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label
                    htmlFor="pkg-rev"
                    className="block font-bold text-slate-700"
                  >
                    Revizyon Hakkı
                  </label>
                  <input
                    id="pkg-rev"
                    type="number"
                    min={0}
                    max={5}
                    value={props.newPkgRevisions}
                    onChange={(e) =>
                      props.setNewPkgRevisions(Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="pkg-usage"
                  className="block font-bold text-slate-700"
                >
                  Kullanım ve Yayın Kapsamı
                </label>
                <input
                  id="pkg-usage"
                  type="text"
                  value={props.newPkgUsage}
                  onChange={(e) => props.setNewPkgUsage(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="rounded-xl bg-emerald-50 p-3 text-emerald-950">
                <div className="flex justify-between">
                  <span>Markanın ödeyeceği paket:</span>
                  <strong>
                    {props.newPkgPriceTl.toLocaleString("tr-TR")} TL
                  </strong>
                </div>
                <div className="mt-1 flex justify-between text-sm font-black text-emerald-800">
                  <span>Sana kalacak kazanç:</span>
                  <span>
                    {(props.newPkgPriceTl * 0.85).toLocaleString("tr-TR")} TL
                  </span>
                </div>
              </div>

              {props.packageError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-2.5 font-semibold text-red-700"
                >
                  {props.packageError}
                </p>
              ) : null}

              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 py-2.5 font-bold text-white hover:bg-emerald-700"
              >
                + Hizmet Paketini Vitrine Ekle
              </button>
            </form>
          </div>
        </div>
      )}

      {(props.activeTab === "overview" || props.activeTab === "delivery") && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Gerçek Sipariş ve Teslimat Odası ({props.ledgerOrders.length} Kayıt)
          </span>
          <h2 className="mt-1 text-lg font-black text-slate-950">
            Çekim Başlatma, Taslak Video Onayı ve #reklam Canlı Yayın Teslimi
          </h2>
          {props.ledgerOrders.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-xs text-slate-600">
              Henüz adınıza açılmış aktif bir sipariş bulunmuyor. Markalar
              hizmet paketlerinizi satın aldığında veya teklifinizi onayladığında
              tüm sipariş adımları ve sözleşme PDF&apos;iniz burada listelenir.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {props.ledgerOrders.map((ord) => {
                const effStatus = ord.rawStatus || ord.state;
                const creatorNetTl = Math.round(ord.grossTl * 0.85);
                const maxRev = ord.maxRevisions ?? 2;
                const usedRev = ord.revisionsUsed ?? 0;
                const isBusy = orderBusyCode === ord.orderCode;
                const isDisclosureChecked =
                  disclosureChecks[ord.orderCode] ?? true;

                return (
                  <div
                    key={ord.orderCode}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <strong className="font-mono text-sm text-indigo-950">
                          {ord.orderCode}
                        </strong>{" "}
                        <span className="text-slate-600">
                          • {ord.brandName} • {ord.serviceTitle}
                        </span>
                        <p className="mt-0.5 font-semibold text-slate-800">
                          Brüt: {ord.grossTl.toLocaleString("tr-TR")} TL → Net %85
                          Hakediş:{" "}
                          <strong className="text-emerald-700">
                            {creatorNetTl.toLocaleString("tr-TR")} TL
                          </strong>{" "}
                          <span className="text-slate-500">
                            • Revizyon: {usedRev}/{maxRev}
                          </span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void props.onOpenOrderContract(ord)}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-3 py-1 font-bold text-slate-800 hover:bg-slate-100"
                        >
                          <FileText size={13} />
                          Sözleşme / PDF
                        </button>
                        <span className="rounded-full bg-indigo-100 px-3 py-1 font-extrabold text-indigo-900">
                          {effStatus === "PAYMENT_PENDING" ||
                          effStatus === "PAYMENT_REVIEW"
                            ? "Ödeme Onayı Bekleniyor"
                            : effStatus === "PAID"
                              ? "Emanet Onaylandı — Çekime Başla"
                              : effStatus === "IN_PROGRESS"
                                ? "Çekim / Prodüksiyonda"
                                : effStatus === "CONTENT_SUBMITTED"
                                  ? "Taslak Marka Onayında"
                                  : effStatus === "REVISION_REQUESTED"
                                    ? "Revizyon İsteniyor"
                                    : effStatus === "CONTENT_APPROVED"
                                      ? "Taslak Onaylı — Canlı Yayın Bekleniyor"
                                      : effStatus === "PUBLISHED"
                                        ? "Canlı Yayında — Marka Onayı Bekleniyor"
                                        : effStatus === "PAYOUT_COMPLETED"
                                          ? "%85 Hakediş Ödendi"
                                          : effStatus === "COMPLETED" ||
                                              effStatus === "PAYOUT_PENDING"
                                            ? "%85 Hakediş Kuyruğunda"
                                            : effStatus}
                        </span>
                      </div>
                    </div>

                    {effStatus === "PAID" && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3">
                        <span className="font-semibold text-indigo-950">
                          Marka ödemesi emanette güvence altında. Çekimi başlattığınızı bildirin:
                        </span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void runCreatorOrderStep(
                              ord,
                              "IN_PROGRESS",
                              "İçerik üreticisi çekim ve prodüksiyon sürecini başlattı."
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                        >
                          <PlayCircle size={14} />
                          {isBusy ? "Başlatılıyor..." : "Çekime Başla"}
                        </button>
                      </div>
                    )}

                    {(effStatus === "IN_PROGRESS" ||
                      effStatus === "REVISION_REQUESTED") && (
                      <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                        {effStatus === "REVISION_REQUESTED" &&
                        ord.lastRevisionReason ? (
                          <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 font-bold text-amber-950">
                            Marka Revizyon Notu ({usedRev}/{maxRev}):{" "}
                            {ord.lastRevisionReason}
                          </p>
                        ) : null}
                        <p className="font-bold text-slate-800">
                          1. Adım: Taslak Video / Önizleme Bağlantısı Gönderin
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <input
                            type="url"
                            value={draftUrls[ord.orderCode] || ""}
                            onChange={(e) =>
                              setDraftUrls((prev) => ({
                                ...prev,
                                [ord.orderCode]: e.target.value,
                              }))
                            }
                            placeholder="https://drive.google.com/... veya liste dışı taslak linki"
                            className="rounded-xl border border-slate-300 px-3 py-2"
                          />
                          <input
                            type="text"
                            value={draftNotes[ord.orderCode] || ""}
                            onChange={(e) =>
                              setDraftNotes((prev) => ({
                                ...prev,
                                [ord.orderCode]: e.target.value,
                              }))
                            }
                            placeholder="Markaya taslak notu (opsiyonel)"
                            className="rounded-xl border border-slate-300 px-3 py-2"
                          />
                          <button
                            type="button"
                            disabled={
                              isBusy ||
                              !(draftUrls[ord.orderCode] || "")
                                .trim()
                                .startsWith("http")
                            }
                            onClick={() =>
                              void runCreatorOrderStep(
                                ord,
                                "CONTENT_SUBMITTED",
                                (draftNotes[ord.orderCode] || "").trim() ||
                                  "Taslak içerik marka onayı için gönderildi.",
                                {
                                  submittedContentUrl: (
                                    draftUrls[ord.orderCode] || ""
                                  ).trim(),
                                }
                              )
                            }
                            className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            {isBusy
                              ? "Gönderiliyor..."
                              : "Taslak İçeriği Gönder"}
                          </button>
                        </div>
                      </div>
                    )}

                    {effStatus === "CONTENT_APPROVED" && (
                      <div className="mt-3 space-y-2 rounded-xl border border-emerald-300 bg-emerald-50/70 p-3">
                        <p className="font-bold text-emerald-950">
                          2. Adım: Taslağınız onaylandı! Canlı paylaşımı yapıp linki girin:
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <input
                            type="url"
                            value={liveUrls[ord.orderCode] || ""}
                            onChange={(e) =>
                              setLiveUrls((prev) => ({
                                ...prev,
                                [ord.orderCode]: e.target.value,
                              }))
                            }
                            placeholder="https://www.instagram.com/reel/... (Canlı URL)"
                            className="rounded-xl border border-slate-300 bg-white px-3 py-2 sm:col-span-2"
                          />
                          <button
                            type="button"
                            disabled={
                              isBusy ||
                              !isDisclosureChecked ||
                              !(liveUrls[ord.orderCode] || "")
                                .trim()
                                .startsWith("http")
                            }
                            onClick={() =>
                              void runCreatorOrderStep(
                                ord,
                                "PUBLISHED",
                                "Canlı yayın #reklam etiketiyle paylaşıldı.",
                                {
                                  publishedPostUrl: (
                                    liveUrls[ord.orderCode] || ""
                                  ).trim(),
                                  sponsorDisclosureConfirmed: isDisclosureChecked,
                                }
                              )
                            }
                            className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {isBusy
                              ? "Kaydediliyor..."
                              : "Canlı Yayın Linkini Gönder (#reklam)"}
                          </button>
                        </div>
                        <label className="flex items-center gap-2 text-[11px] font-semibold text-emerald-950">
                          <input
                            type="checkbox"
                            checked={isDisclosureChecked}
                            onChange={(e) =>
                              setDisclosureChecks((prev) => ({
                                ...prev,
                                [ord.orderCode]: e.target.checked,
                              }))
                            }
                          />
                          Ticaret Bakanlığı gereği paylaşımda görünür #reklam / #işbirliği etiketi eklendiğini onaylıyorum.
                        </label>
                      </div>
                    )}

                    {ord.submittedContentUrl ? (
                      <p className="mt-2 text-slate-600">
                        Taslak Linki:{" "}
                        <a
                          href={ord.submittedContentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-indigo-700 underline"
                        >
                          {ord.submittedContentUrl}
                        </a>
                      </p>
                    ) : null}

                    {ord.publishedPostUrl ? (
                      <p className="mt-1 font-semibold text-emerald-800">
                        Canlı Yayın Linki:{" "}
                        <a
                          href={ord.publishedPostUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          {ord.publishedPostUrl}
                        </a>
                      </p>
                    ) : null}

                    <OrderCommunicationBox order={ord} viewerRole="CREATOR" />
                  </div>
                );
              })}
            </div>
          )}
          {props.creatorDeliveryMsg ? (
            <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-900">
              {props.creatorDeliveryMsg}
            </p>
          ) : null}
        </div>
      )}

      {(props.activeTab === "overview" || props.activeTab === "delivery") && (
        <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Hakediş Ödeme Hesabım (Gizli • Yalnızca Sen &amp; Süperadmin)
              </span>
              <h2 className="mt-1 text-lg font-black text-slate-950">
                %85 Hakediş IBAN &amp; Vergi Bilgilerim
              </h2>
            </div>
            {props.payoutInfo.iban ? (
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                ✓ IBAN Kayıtlı ({props.payoutInfo.formattedIban || props.payoutInfo.iban})
              </span>
            ) : (
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                Ödeme Almak İçin IBAN Ekleyin
              </span>
            )}
          </div>

          <form
            onSubmit={props.onSavePayoutInfo}
            className="mt-4 grid grid-cols-1 gap-3.5 text-xs sm:grid-cols-3"
          >
            <div>
              <label htmlFor="pay-holder" className="block font-bold text-slate-700">
                Hesap Sahibi Ad Soyad / Firma Unvanı
              </label>
              <input
                id="pay-holder"
                type="text"
                required
                minLength={3}
                value={props.payoutInfo.bankAccountHolder}
                onChange={(e) =>
                  props.setPayoutInfo({
                    ...props.payoutInfo,
                    bankAccountHolder: e.target.value,
                  })
                }
                placeholder="Örn: Ayşe Demir"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="pay-bank" className="block font-bold text-slate-700">
                Banka Adı
              </label>
              <input
                id="pay-bank"
                type="text"
                required
                minLength={2}
                value={props.payoutInfo.bankName}
                onChange={(e) =>
                  props.setPayoutInfo({
                    ...props.payoutInfo,
                    bankName: e.target.value,
                  })
                }
                placeholder="Örn: Ziraat Bankası / Garanti BBVA"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="pay-iban" className="block font-bold text-slate-700">
                TR IBAN Numaranız
              </label>
              <input
                id="pay-iban"
                type="text"
                required
                value={props.payoutInfo.iban}
                onChange={(e) =>
                  props.setPayoutInfo({
                    ...props.payoutInfo,
                    iban: e.target.value.toUpperCase(),
                  })
                }
                placeholder="TR00 0000 0000 0000 0000 0000 00"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
              />
            </div>

            <div>
              <label htmlFor="pay-tax-status" className="block font-bold text-slate-700">
                Vergi / Fatura Statüsü
              </label>
              <select
                id="pay-tax-status"
                value={props.payoutInfo.taxStatus}
                onChange={(e) =>
                  props.setPayoutInfo({
                    ...props.payoutInfo,
                    taxStatus: e.target.value as CreatorPayoutSummary["taxStatus"],
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                <option value="INDIVIDUAL_WITHHOLDING">
                  193 GVK 20/B Sosyal Medya İstisna / Bireysel
                </option>
                <option value="COMPANY_INVOICE">
                  Şahıs / Limited / A.Ş. Şirket (Fatura Kesebilirim)
                </option>
              </select>
            </div>

            {props.payoutInfo.taxStatus === "COMPANY_INVOICE" ? (
              <>
                <div>
                  <label htmlFor="pay-tax-office" className="block font-bold text-slate-700">
                    Vergi Dairesi
                  </label>
                  <input
                    id="pay-tax-office"
                    type="text"
                    required
                    value={props.payoutInfo.taxOffice}
                    onChange={(e) =>
                      props.setPayoutInfo({
                        ...props.payoutInfo,
                        taxOffice: e.target.value,
                      })
                    }
                    placeholder="Örn: Kadıköy V.D."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="pay-tax-no" className="block font-bold text-slate-700">
                    Vergi No / TCKN (10-11 Hane)
                  </label>
                  <input
                    id="pay-tax-no"
                    type="text"
                    required
                    value={props.payoutInfo.taxNumber}
                    onChange={(e) =>
                      props.setPayoutInfo({
                        ...props.payoutInfo,
                        taxNumber: e.target.value,
                      })
                    }
                    placeholder="Örn: 1234567890"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
              </>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
              <button
                type="submit"
                disabled={props.payoutSaving || props.isAdminPreview}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {props.payoutSaving
                  ? "Kaydediliyor..."
                  : "IBAN & Hakediş Bilgilerimi Kaydet"}
              </button>
              {props.payoutNotice ? (
                <span role="status" className="font-bold text-emerald-700">
                  ✓ {props.payoutNotice}
                </span>
              ) : null}
              {props.payoutError ? (
                <span role="alert" className="font-bold text-red-700">
                  {props.payoutError}
                </span>
              ) : null}
            </div>
          </form>

          <SocialVerifyBox
            creatorProfile={props.creatorProfile}
            setCreatorProfile={props.setCreatorProfile}
            isAdminPreview={props.isAdminPreview}
          />
        </div>
      )}

      {(props.activeTab === "overview" || props.activeTab === "campaigns") && (
        <div className="rounded-3xl border border-indigo-200 bg-white p-6 shadow-2xs">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
            Açık Marka Kampanyaları ({props.openCampaigns.length} İlan)
          </span>
          <h2 className="mt-1 text-lg font-black text-slate-950">
            Marka İlanlarına Ücretsiz Teklif Ver (%85 Net Hakediş)
          </h2>

          {!hasLiveProfile ? (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <p className="font-bold">
                Teklif göndermek için yayıncı profilinizi tamamlayın
              </p>
              <p className="mt-1">
                Açık marka kampanyalarına başvurabilmek için önce yukarıdaki{" "}
                <span className="font-semibold">Profilim</span> bölümünden şehir,
                kategori ve iletişim bilgilerinizi kaydederek profilinizi yayına
                almanız gerekir.
              </p>
            </div>
          ) : null}

          {props.openCampaigns.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-xs text-slate-600">
              Şu anda başvuruya açık yeni marka kampanyası bekleniyor. Hizmet
              paketlerinizi oluşturarak markaların size doğrudan sipariş
              vermesini sağlayabilirsiniz.
            </p>
          ) : (
            <form
              onSubmit={props.onSubmitProposal}
              className="mt-4 grid grid-cols-1 gap-3.5 text-xs sm:grid-cols-3"
            >
              <div className="sm:col-span-3">
                <label
                  htmlFor="prp-campaign"
                  className="block font-bold text-slate-700"
                >
                  Başvurulacak Marka Kampanyası
                </label>
                <select
                  id="prp-campaign"
                  required
                  value={props.selectedCampaignId}
                  onChange={(e) => props.setSelectedCampaignId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5"
                >
                  <option value="">Kampanya Seçin...</option>
                  {props.openCampaigns.map((cmp) => {
                    const isGuaranteed =
                      cmp.fundingModel === "PREPAID" &&
                      cmp.fundingStatus === "FUNDED";
                    const shownBudget =
                      isGuaranteed && typeof cmp.remainingTl === "number"
                        ? `✓ Bütçesi Garantili • Kalan: ${cmp.remainingTl.toLocaleString("tr-TR")} TL`
                        : `${cmp.budgetTl.toLocaleString("tr-TR")} TL`;
                    return (
                      <option key={cmp.id} value={cmp.id}>
                        [
                        {
                          (
                            CAMPAIGN_TYPE_LABELS[cmp.campaignType || "PAID"] ||
                            CAMPAIGN_TYPE_LABELS.PAID
                          ).tr
                        }
                        ] {cmp.brandName} — {cmp.title} ({shownBudget} •{" "}
                        {cmp.platform})
                      </option>
                    );
                  })}
                </select>
                {(() => {
                  const selCmp = props.openCampaigns.find(
                    (c) => c.id === props.selectedCampaignId
                  );
                  if (!selCmp || selCmp.distributionMode !== "FOLLOWER_POOL") {
                    return null;
                  }
                  const poolNetTl = Math.round((selCmp.remainingTl ?? selCmp.budgetTl) * 0.85);
                  return (
                    <div className="mt-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-[11px] text-sky-950">
                      <strong>⚖️ Takipçiye Göre Havuz Dağıtımı Kampanyası:</strong>{" "}
                      Marka dağıtım yaptığında onaylı takipçi sayınız ve{" "}
                      {selCmp.poolUgcAddonTl && selCmp.poolUgcAddonTl > 0 ? (
                        <strong>
                          +{selCmp.poolUgcAddonTl.toLocaleString("tr-TR")} TL sabit UGC ek
                          ücreti
                        </strong>
                      ) : (
                        "yayın payınız"
                      )}{" "}
                      esas alınarak net <strong>%85 hakedişiniz</strong> hesaplanır (dağıtılacak
                      havuzun toplam net %85 yayıncı payı:{" "}
                      <strong>{poolNetTl.toLocaleString("tr-TR")} TL</strong>). Başvuru için
                      referans bir tutar girip notunuzu bırakabilirsiniz.
                    </div>
                  );
                })()}
              </div>

              <div>
                <label
                  htmlFor="prp-price"
                  className="block font-bold text-slate-700"
                >
                  Teklif Fiyatınız (TL)
                </label>
                <TlAmountInput
                  id="prp-price"
                  name="proposalPrice"
                  required
                  placeholder="Örn: 2500 veya 2.500"
                  value={props.proposalPriceTl}
                  onChange={props.setProposalPriceTl}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
                <span className="mt-1 block text-[11px] font-bold text-emerald-700">
                  Senin %85 Payın:{" "}
                  {Math.round(props.proposalPriceTl * 0.85).toLocaleString(
                    "tr-TR"
                  )}{" "}
                  TL
                </span>
              </div>

              <div>
                <label
                  htmlFor="prp-days"
                  className="block font-bold text-slate-700"
                >
                  Teslim Süresi (Gün)
                </label>
                <input
                  id="prp-days"
                  type="number"
                  min={1}
                  max={60}
                  required
                  value={props.proposalDays}
                  onChange={(e) => props.setProposalDays(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="prp-pitch"
                  className="block font-bold text-slate-700"
                >
                  Markaya Mesajınız &amp; Çekim Öneriniz (En az 20 karakter)
                </label>
                <textarea
                  id="prp-pitch"
                  rows={2}
                  required
                  minLength={20}
                  value={props.proposalPitch}
                  onChange={(e) => props.setProposalPitch(e.target.value)}
                  placeholder="Örn: Ürününüzü günlük bakım rutinimde doğal ışıkta 45 sn Reels olarak çekip 3 günde teslim edebilirim."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
                <button
                  type="submit"
                  disabled={props.proposalBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 font-black text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Send size={14} />
                  {props.proposalBusy
                    ? "Teklif Gönderiliyor..."
                    : "Markaya Ücretsiz Teklif Gönder"}
                </button>
                {props.proposalNotice ? (
                  <span className="font-bold text-emerald-700">
                    ✓ {props.proposalNotice}
                  </span>
                ) : null}
                {props.proposalError ? (
                  <span role="alert" className="font-bold text-red-700">
                    {props.proposalError}
                  </span>
                ) : null}
              </div>
            </form>
          )}

          {props.ownProposals.length > 0 ? (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Gönderdiğim Teklifler ({props.ownProposals.length})
              </h3>
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {props.ownProposals.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <strong className="text-slate-900">
                        {p.priceTl.toLocaleString("tr-TR")} TL •{" "}
                        {p.deliveryDays} Gün
                      </strong>
                      <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 font-bold text-indigo-900">
                        {p.status === "ACCEPTED"
                          ? "Onaylandı"
                          : p.status === "REJECTED"
                            ? "Reddedildi"
                            : "Marka İncelemesinde"}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-slate-600">
                      {p.pitchMessage}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {(props.activeTab === "overview" || props.activeTab === "campaigns") && (
        <div className="mt-6">
          <BrandOffersPanel
            mode="CREATOR"
            locale={props.locale}
            creatorUsername={props.creatorProfile.username}
            onOrderCreated={props.onRefreshWorkspace}
          />
        </div>
      )}
    </>
  );
}
