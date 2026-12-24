import Link from "next/link";
import {
  ArrowRight,
  BadgePercent,
  CheckCircle2,
  FileCheck2,
  HandCoins,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { INITIAL_CATEGORIES } from "@/lib/data/catalog";
import { localizedPath } from "@/lib/i18n/paths";
import type { SupportedLocale } from "@/lib/types/domain";

interface AgencyDifferentiatorsSectionProps {
  locale: SupportedLocale;
}

export function AgencyDifferentiatorsSection({
  locale,
}: AgencyDifferentiatorsSectionProps) {
  const isTr = locale === "tr";
  const categoryCount = INITIAL_CATEGORIES.length;

  const pillars = isTr
    ? [
        {
          Icon: BadgePercent,
          tag: "Klasik Ajans: %20–%40 Kesinti",
          title: "Esnek %15 → %0 Komisyon",
          desc: "Standart oranımız %15'tir (%85 yayıncıda). Sadık ve yüksek performanslı üreticiler için yönetim tarafından komisyon %0–%15 aralığına indirilebilir.",
          accent: "text-emerald-300 bg-emerald-500/15 border-emerald-400/30",
        },
        {
          Icon: HandCoins,
          tag: "Bütçeniz Çöpe Gitmez",
          title: `${categoryCount} Kategori + Özel Teklif Köprüsü`,
          desc: "Her kategoride şeffaf taban fiyat uygulanır. Taban altındaki marka teklifleri de (ör. 3.000 TL) Marka → Admin → Yayıncı onayıyla adil değerlendirilir.",
          accent: "text-indigo-300 bg-indigo-500/15 border-indigo-400/30",
        },
        {
          Icon: ShieldCheck,
          tag: "Ajanslarda 30–60 Gün Vade",
          title: "Emanet Korumalı Peşin Ödeme",
          desc: "Marka tutarı iş başlamadan Peteks kurumsal hesabında güvenceye alır; teslimat ve #reklam onayı tamamlandığında yayıncı hakedişi bekletilmeden ödenir.",
          accent: "text-sky-300 bg-sky-500/15 border-sky-400/30",
        },
        {
          Icon: FileCheck2,
          tag: "Hukuki & Vergisel Rahatlık",
          title: "Otomatik Sözleşme & 20/B Uyumu",
          desc: "Sipariş anında kapsam ve revizyon kilitlenir. #reklam / #işbirliği kontrolü, TR IBAN Mod-97 doğrulaması ve 193 GVK 20/B / şirket faturası hazırdır.",
          accent: "text-amber-300 bg-amber-500/15 border-amber-400/30",
        },
        {
          Icon: Users,
          tag: "Sıfır Sahte Profil",
          title: "Gerçek Veri & Etiketli Metrikler",
          desc: "Vitrinde yalnızca gerçek, onaylı üreticiler yer alır. Ücretli sıralama manipülasyonu yoktur; metrik kaynakları (API / Yönetici / Beyan) açıkça yazılır.",
          accent: "text-rose-300 bg-rose-500/15 border-rose-400/30",
        },
        {
          Icon: Sparkles,
          tag: "Markaya %0 Ek Ücret",
          title: "Akıllı Brief & Havuz Kampanya",
          desc: "Abonelik veya ilan ücreti yoktur. Web sitenizden ücretsiz kampanya brief'i oluşturun ya da tek bütçeyle takipçi ağırlıklı havuz dağıtımı başlatın.",
          accent: "text-violet-300 bg-violet-500/15 border-violet-400/30",
        },
      ]
    : [
        {
          Icon: BadgePercent,
          tag: "Agencies: 20%–40% Cuts",
          title: "Flexible 15% → 0% Commission",
          desc: "Our standard rate is 15% (85% creator payout). For loyal and high-performing creators, admins can lower the fee between 0% and 15%.",
          accent: "text-emerald-300 bg-emerald-500/15 border-emerald-400/30",
        },
        {
          Icon: HandCoins,
          tag: "No Lost Deals",
          title: `${categoryCount} Categories + Custom Offers`,
          desc: "Transparent category floor pricing protects value while letting lower brand budgets route through Brand → Admin → Creator approval.",
          accent: "text-indigo-300 bg-indigo-500/15 border-indigo-400/30",
        },
        {
          Icon: ShieldCheck,
          tag: "End 30–60 Day Net Terms",
          title: "Bank-Verified Escrow Protection",
          desc: "Brands fund upfront under Peteks corporate account protection; funds release only after deliverable approval and #ad disclosure verification.",
          accent: "text-sky-300 bg-sky-500/15 border-sky-400/30",
        },
        {
          Icon: FileCheck2,
          tag: "Legal & Tax Ready",
          title: "Locked Contracts & Tax Status",
          desc: "Scope, deadlines, and usage rights lock per order alongside mandatory #ad checks, TR IBAN Mod-97 verification, and tax/invoice selection.",
          accent: "text-amber-300 bg-amber-500/15 border-amber-400/30",
        },
        {
          Icon: Users,
          tag: "Zero Fake Profiles",
          title: "Real Data & Metric Attribution",
          desc: "Only real approved creators appear publicly—no paid ranking boosts and clear metric attribution (API, Admin, or User Declared).",
          accent: "text-rose-300 bg-rose-500/15 border-rose-400/30",
        },
        {
          Icon: Sparkles,
          tag: "0% Brand Surcharge",
          title: "AI Brief & Follower Pools",
          desc: "No subscriptions or listing fees. Generate free campaign briefs from your website or allocate one prepaid budget across multiple creators.",
          accent: "text-violet-300 bg-violet-500/15 border-violet-400/30",
        },
      ];

  const miniMatrix = isTr
    ? [
        ["Markaya Ek Komisyon", "0 TL", "%20–%40", "Belirsiz"],
        ["Yayıncı Net Kazancı", "%85 – %100*", "%50–%70", "Tahsilat riski"],
        ["Düşük Bütçe Teklifi", "Admin + Yayıncı Onaylı", "Genelde ret", "Pazarlık kaosu"],
        ["Ödeme Güvencesi", "Peşin Emanet (Peteks)", "30–60 gün vade", "Yok"],
        ["Yasal #reklam & Sözleşme", "Otomatik & Zorunlu", "Manuel", "Yok"],
      ]
    : [
        ["Brand Surcharge", "TRY 0", "20%–40%", "Unclear"],
        ["Creator Net Share", "85%–100%*", "50%–70%", "Collection risk"],
        ["Custom Lower Offer", "Admin + Creator Review", "Often rejected", "Messy DMs"],
        ["Payment Safety", "Upfront Escrow (Peteks)", "30–60 day delay", "None"],
        ["#ad & Contract Lock", "Built-in & Enforced", "Manual", "None"],
      ];

  return (
    <section className="cv-auto border-b border-slate-800 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950 py-14 text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
              <CheckCircle2 size={13} aria-hidden="true" />
              {isTr
                ? "Ajanslardan Farkımız"
                : "Why Brands & Creators Switch"}
            </span>
            <h2 className="mt-3 text-2xl font-black tracking-tight sm:text-4xl">
              {isTr
                ? "Klasik Ajansların Kesintisine ve Gecikmesine Son"
                : "Built to Outperform Traditional Agencies"}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300 sm:text-base">
              {isTr
                ? "Hem markanın bütçesini hem içerik üreticisinin emeğini koruyan, şeffaf fiyatlı ve kurumsal güvenceli yeni nesil iş birliği modeli."
                : "A transparent, contract-backed marketplace designed so brands pay zero markups and creators earn more with zero collection risk."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href={localizedPath(locale, "compare")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-black text-slate-950 transition hover:bg-emerald-400"
            >
              {isTr ? "Detaylı Karşılaştırma" : "Full Comparison"}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link
              href={localizedPath(locale, "brandScan")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
            >
              {isTr ? "Ücretsiz Marka Tarama" : "Free Brand Scan"}
            </Link>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {pillars.map(({ Icon, tag, title, desc, accent }) => (
            <div
              key={title}
              className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-xs transition hover:border-white/25 hover:bg-white/10"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex size-9 items-center justify-center rounded-xl border ${accent}`}
                >
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-bold text-slate-200">
                  {tag}
                </span>
              </div>
              <h3 className="mt-3.5 text-base font-black text-white">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {desc}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-white/5">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 uppercase tracking-wider text-slate-300">
                  <th className="px-4 py-3">
                    {isTr ? "Kriter" : "Criterion"}
                  </th>
                  <th className="px-4 py-3 text-emerald-300">InfluNex</th>
                  <th className="px-4 py-3">
                    {isTr ? "Klasik Ajans" : "Traditional Agency"}
                  </th>
                  <th className="px-4 py-3">
                    {isTr ? "Bireysel DM" : "Direct DM"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {miniMatrix.map(([label, influnex, agency, dm]) => (
                  <tr key={label} className="hover:bg-white/5">
                    <td className="px-4 py-2.5 font-bold text-white">{label}</td>
                    <td className="px-4 py-2.5 font-black text-emerald-300">
                      {influnex}
                    </td>
                    <td className="px-4 py-2.5 text-slate-300">{agency}</td>
                    <td className="px-4 py-2.5 text-slate-400">{dm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-white/10 px-4 py-2 text-[11px] text-slate-400">
            {isTr
              ? "* Standart platform komisyonu %15'tir (%85 yayıncı kazancı). Yönetim tarafından sadakat/performansa göre yayıncıya özel %0–%15 aralığına düşürülebilir."
              : "* Standard platform commission is 15% (85% creator payout). Admins may lower rates between 0% and 15% per creator."}
          </p>
        </div>
      </div>
    </section>
  );
}
