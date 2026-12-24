"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import type { SupportedLocale } from "@/lib/types/domain";

const LazyBrandIntroDialog = dynamic(
  () => import("./BrandIntroDialog").then((m) => m.BrandIntroDialog),
  { ssr: false }
);

export function BrandIntroOverlay({
  locale = "tr",
}: {
  locale?: SupportedLocale;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get("intro") === "1") {
        setVisible(true);
      }
    } catch {
      // Keep intro strictly opt-in so Hero LCP paints immediately on initial visit.
    }
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setVisible(true)}
        className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/80 px-3 py-1 text-xs font-bold text-indigo-800 transition hover:bg-indigo-100"
      >
        <Play size={12} className="fill-indigo-600 text-indigo-600" />
        {locale === "tr" ? "6 sn Tanıtımı İzle" : "Watch 6s Intro"}
      </button>

      {visible ? (
        <LazyBrandIntroDialog
          locale={locale}
          onClosed={() => setVisible(false)}
        />
      ) : null}
    </>
  );
}
