import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Sayfa Bulunamadı (404)",
  description:
    "Aradığınız sayfa taşınmış veya kaldırılmış olabilir. InfluNex üzerindeki güncel influencer, UGC, model ve kampanya sayfalarına buradan ulaşabilirsiniz.",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center px-6 py-20 text-center">
      <span className="rounded-full border border-indigo-200 bg-indigo-50 px-4 py-1 text-xs font-extrabold tracking-wider text-indigo-700">
        HTTP 404 • SAYFA BULUNAMADI
      </span>
      <h1 className="mt-5 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
        Aradığınız sayfa bulunamadı
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
        Bağlantı güncellenmiş, kaldırılmış veya hatalı yazılmış olabilir.
        Aşağıdaki bölümlerden doğrudan devam edebilirsiniz.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/tr"
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700"
        >
          Ana Sayfaya Dön
        </Link>
        <Link
          href="/tr/influencer"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
        >
          Influencer Keşfet
        </Link>
        <Link
          href="/tr/ugc"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
        >
          UGC Üreticileri
        </Link>
        <Link
          href="/tr/model-cast"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
        >
          Model &amp; Cast
        </Link>
        <Link
          href="/tr/reklam-yuzu"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
        >
          Reklam Yüzü
        </Link>
        <Link
          href="/en"
          className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          English Home
        </Link>
      </div>
    </main>
  );
}
