"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, Printer, QrCode, Share2 } from "lucide-react";

interface CreatorMediaKitBarProps {
  profileUrl: string;
  displayName: string;
  locale?: "tr" | "en";
  cardPath?: string;
}

export function CreatorMediaKitBar({
  profileUrl,
  displayName,
  locale = "tr",
  cardPath,
}: CreatorMediaKitBarProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(profileUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored when clipboard permission is unavailable
    }
  }

  function handlePrint() {
    window.print();
  }

  const shareText =
    locale === "tr"
      ? `${displayName} - InfluNex Medya Kiti ve İş Birliği Profili: ${profileUrl}`
      : `${displayName} - InfluNex Media Kit & Collaboration Profile: ${profileUrl}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 print:hidden">
      <button
        type="button"
        onClick={handlePrint}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-50"
      >
        <Printer size={14} aria-hidden="true" />
        {locale === "tr" ? "Medya Kiti (PDF)" : "Media Kit (PDF)"}
      </button>
      {cardPath ? (
        <Link
          href={cardPath}
          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-900 transition hover:bg-indigo-100"
        >
          <QrCode size={14} aria-hidden="true" />
          {locale === "tr" ? "Dijital Kartvizit ↗" : "Digital Business Card ↗"}
        </Link>
      ) : null}
      <button
        type="button"
        onClick={() => void handleCopy()}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-50"
      >
        {copied ? (
          <>
            <Check size={14} className="text-emerald-700" aria-hidden="true" />
            {locale === "tr" ? "Link Kopyalandı" : "Link Copied"}
          </>
        ) : (
          <>
            <Copy size={14} aria-hidden="true" />
            {locale === "tr" ? "Profil Linkini Kopyala" : "Copy Profile Link"}
          </>
        )}
      </button>
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100"
      >
        <Share2 size={14} aria-hidden="true" />
        {locale === "tr" ? "WhatsApp’ta Paylaş" : "Share on WhatsApp"}
      </a>
    </div>
  );
}
