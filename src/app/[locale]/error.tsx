"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  attemptOneShotReload,
  isRecoverableChunkError,
} from "@/lib/client/errorRecovery";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const params = useParams<{ locale?: string }>();
  const isEn = params?.locale === "en";
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    if (isRecoverableChunkError(error) && attemptOneShotReload()) {
      setReloading(true);
    }
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-4 py-16">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
          InfluNex
        </p>
        <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
          {reloading
            ? isEn
              ? "Loading the latest version..."
              : "Güncel sürüm yükleniyor..."
            : isEn
              ? "Temporary error loading this page"
              : "Sayfa yüklenirken geçici bir sorun oluştu"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {reloading
            ? isEn
              ? "A new update was deployed. Reloading automatically."
              : "Yeni bir güncelleme yayınlandı. Sayfa otomatik yenileniyor."
            : isEn
              ? "This may happen right after a site update or brief connection issue. Refreshing usually resolves it."
              : "Yeni bir site güncellemesi veya kısa süreli bağlantı kesintisi nedeniyle bu hata oluşabilir. Sayfayı yenileyerek devam edebilirsiniz."}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700"
          >
            {isEn ? "Refresh Page" : "Sayfayı Yenile"}
          </button>
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            {isEn ? "Try Again" : "Tekrar Dene"}
          </button>
          <a
            href={isEn ? "/en" : "/tr"}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            {isEn ? "Home" : "Ana Sayfa"}
          </a>
        </div>
        {error.digest ? (
          <p className="mt-4 text-xs text-slate-400">
            {isEn ? "Error code:" : "Hata kodu:"} {error.digest}
          </p>
        ) : null}
      </div>
    </div>
  );
}
