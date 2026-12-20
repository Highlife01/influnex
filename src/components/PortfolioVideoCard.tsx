"use client";

import { useState } from "react";
import { Play } from "lucide-react";

interface PortfolioVideoCardProps {
  src: string;
  title: string;
  poster?: string;
  className?: string;
  locale?: "tr" | "en";
}

/**
 * Click-to-play portfolio video wrapper.
 * Avoids downloading video bytes or metadata until the visitor explicitly plays,
 * speeding up profile loads and reducing Firebase Storage egress costs.
 */
export function PortfolioVideoCard({
  src,
  title,
  poster,
  className = "h-80 w-full bg-slate-950",
  locale = "tr",
}: PortfolioVideoCardProps) {
  const [activated, setActivated] = useState(false);

  if (activated) {
    return (
      <div className={className}>
        <video
          src={src}
          controls
          autoPlay
          playsInline
          preload="auto"
          poster={poster}
          aria-label={title}
          className="h-full w-full bg-slate-950 object-contain"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setActivated(true)}
      aria-label={
        locale === "tr" ? `${title} videosunu oynat` : `Play video: ${title}`
      }
      className={`group relative flex cursor-pointer items-center justify-center overflow-hidden bg-slate-950 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${className}`}
    >
      {poster ? (
        <img
          src={poster}
          alt={title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover opacity-80 transition duration-200 group-hover:scale-105 group-hover:opacity-90"
        />
      ) : (
        <div
          aria-hidden="true"
          className="h-full w-full bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900"
        />
      )}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/35 px-4 text-center transition group-hover:bg-slate-950/20">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-indigo-700 shadow-lg transition group-hover:scale-105">
          <Play size={24} className="ml-0.5 fill-indigo-700" aria-hidden="true" />
        </span>
        <span className="rounded-full bg-slate-950/80 px-3 py-1 text-xs font-bold text-white">
          {locale === "tr" ? "Videoyu Oynat" : "Play Video"}
        </span>
      </div>
    </button>
  );
}
