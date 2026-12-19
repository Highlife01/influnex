"use client";

import { useEffect, useState } from "react";
import {
  attemptOneShotReload,
  isRecoverableChunkError,
} from "@/lib/client/errorRecovery";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    if (isRecoverableChunkError(error) && attemptOneShotReload()) {
      setReloading(true);
    }
  }, [error]);

  return (
    <html lang="tr" dir="ltr">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#f8fafc",
          color: "#0f172a",
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          padding: "24px",
        }}
      >
        <div
          style={{
            maxWidth: "460px",
            width: "100%",
            backgroundColor: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "20px",
            padding: "28px",
            textAlign: "center",
            boxShadow: "0 10px 30px rgba(15, 23, 42, 0.06)",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "12px",
              fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "#4f46e5",
            }}
          >
            InfluNex
          </p>
          <h1 style={{ margin: "10px 0 8px", fontSize: "22px", fontWeight: 800 }}>
            {reloading
              ? "Güncel sürüm yükleniyor..."
              : "Sayfa yüklenirken geçici bir sorun oluştu"}
          </h1>
          <p
            style={{
              margin: "0 0 20px",
              fontSize: "14px",
              lineHeight: 1.6,
              color: "#475569",
            }}
          >
            {reloading
              ? "Yeni bir güncelleme nedeniyle sayfanız otomatik olarak yenileniyor."
              : "Sürüm güncellemesi veya bağlantı kesintisi nedeniyle bu ekran geçici olarak açılmadı. Sayfayı yenileyerek devam edebilirsiniz."}
          </p>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "10px",
              justifyContent: "center",
            }}
          >
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                cursor: "pointer",
                border: "none",
                borderRadius: "12px",
                backgroundColor: "#4f46e5",
                color: "#ffffff",
                padding: "11px 20px",
                fontSize: "14px",
                fontWeight: 700,
              }}
            >
              Sayfayı Yenile
            </button>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                cursor: "pointer",
                border: "1px solid #cbd5e1",
                borderRadius: "12px",
                backgroundColor: "#ffffff",
                color: "#0f172a",
                padding: "11px 18px",
                fontSize: "14px",
                fontWeight: 600,
              }}
            >
              Tekrar Dene
            </button>
            <a
              href="/tr"
              style={{
                display: "inline-flex",
                alignItems: "center",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                backgroundColor: "#f8fafc",
                color: "#334155",
                padding: "11px 18px",
                fontSize: "14px",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Ana Sayfa
            </a>
          </div>
          {error.digest ? (
            <p style={{ margin: "16px 0 0", fontSize: "11px", color: "#94a3b8" }}>
              Hata kodu: {error.digest}
            </p>
          ) : null}
        </div>
      </body>
    </html>
  );
}
