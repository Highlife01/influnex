"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Copy, ShieldCheck } from "lucide-react";
import { getInfluNexAuth } from "@/lib/firebase/authClient";
import type { CreatorProfileDraft } from "./CreatorStudioView";

interface SocialVerifyBoxProps {
  creatorProfile: CreatorProfileDraft;
  setCreatorProfile: (next: CreatorProfileDraft) => void;
  isAdminPreview?: boolean;
}

type VerifiablePlatform = "INSTAGRAM" | "TIKTOK" | "YOUTUBE";

export function SocialVerifyBox({
  creatorProfile,
  setCreatorProfile,
  isAdminPreview,
}: SocialVerifyBoxProps) {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<VerifiablePlatform>(
    creatorProfile.platform === "TIKTOK" || creatorProfile.platform === "YOUTUBE"
      ? creatorProfile.platform
      : "INSTAGRAM"
  );
  const [profileUrl, setProfileUrl] = useState(
    creatorProfile.platform === "TIKTOK"
      ? creatorProfile.tiktokUrl || ""
      : creatorProfile.socialUrl || ""
  );
  const [code, setCode] = useState("");
  const [codeLoading, setCodeLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const nextUrl =
      platform === "TIKTOK"
        ? creatorProfile.tiktokUrl || ""
        : creatorProfile.socialUrl || "";
    if (nextUrl) {
      setProfileUrl((prev) => prev || nextUrl);
    }
  }, [platform, creatorProfile.socialUrl, creatorProfile.tiktokUrl]);

  async function fetchVerificationCode(targetPlatform: VerifiablePlatform) {
    if (isAdminPreview) return;
    setCodeLoading(true);
    setErrorMsg("");
    try {
      const user = getInfluNexAuth().currentUser;
      if (!user) {
        setErrorMsg("Kod almak için önce oturum açmış olmalısınız.");
        return;
      }
      const idToken = await user.getIdToken();
      const res = await fetch(
        `/api/v1/creators/verify-social?platform=${targetPlatform}`,
        { headers: { Authorization: `Bearer ${idToken}` } }
      );
      const payload = (await res.json().catch(() => ({}))) as {
        code?: string;
        error?: string;
      };
      if (!res.ok || !payload.code) {
        setErrorMsg(payload.error || "Doğrulama kodu oluşturulamadı.");
        return;
      }
      setCode(payload.code);
    } catch {
      setErrorMsg("Doğrulama kodu alınırken bağlantı hatası oluştu.");
    } finally {
      setCodeLoading(false);
    }
  }

  function handlePlatformChange(nextPlatform: VerifiablePlatform) {
    setPlatform(nextPlatform);
    setCopied(false);
    setStatusMsg("");
    setErrorMsg("");
    if (nextPlatform === "TIKTOK" && creatorProfile.tiktokUrl) {
      setProfileUrl(creatorProfile.tiktokUrl);
    } else if (nextPlatform !== "TIKTOK" && creatorProfile.socialUrl) {
      setProfileUrl(creatorProfile.socialUrl);
    }
    void fetchVerificationCode(nextPlatform);
  }

  function handleToggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && !code && !isAdminPreview) {
      void fetchVerificationCode(platform);
    }
  }

  async function handleCopyCode() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleVerifySubmit() {
    if (isAdminPreview || verifying) return;
    setErrorMsg("");
    setStatusMsg("");

    const cleanUrl = profileUrl.trim();
    if (!cleanUrl) {
      setErrorMsg("Lütfen doğrulamak istediğiniz https:// profil bağlantısını girin.");
      return;
    }

    setVerifying(true);
    try {
      const user = getInfluNexAuth().currentUser;
      if (!user) {
        setErrorMsg("Oturum doğrulanamadı; lütfen sayfayı yenileyin.");
        return;
      }
      const idToken = await user.getIdToken();
      const res = await fetch("/api/v1/creators/verify-social", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ platform, profileUrl: cleanUrl }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        verified?: boolean;
        code?: string;
        verifiedFollowerCount?: number | null;
        message?: string;
        error?: string;
      };
      if (payload.code && !code) {
        setCode(payload.code);
      }

      if (!res.ok || !payload.verified) {
        setErrorMsg(
          payload.error ||
            "Hesap şu an otomatik doğrulanamadı. Biyografi kodunu ekledikten sonra tekrar deneyin."
        );
        return;
      }

      setCreatorProfile({
        ...creatorProfile,
        ...(platform === "TIKTOK"
          ? { tiktokUrl: cleanUrl }
          : { socialUrl: cleanUrl }),
        socialVerified: true,
        ...(payload.verifiedFollowerCount && payload.verifiedFollowerCount > 0
          ? { followers: payload.verifiedFollowerCount }
          : {}),
      });
      setStatusMsg(
        payload.message || "Sosyal hesap sahipliği başarıyla doğrulandı!"
      );
    } catch {
      setErrorMsg("Doğrulama isteği gönderilirken bağlantı hatası oluştu.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck
            size={16}
            className={
              creatorProfile.socialVerified
                ? "text-emerald-600"
                : "text-indigo-600"
            }
          />
          <div>
            <p className="font-bold text-slate-900">
              Sosyal Hesap Sahipliği Doğrulama
            </p>
            <p className="text-[11px] text-slate-600">
              {creatorProfile.socialVerified
                ? "Hesabınız doğrulanmış yayıncı rozetine sahip."
                : "Biyografinize tek seferlik kodu ekleyerek hesabınızı doğrulayın; YouTube aboneleri otomatik çekilir."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {creatorProfile.socialVerified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
              <CheckCircle2 size={12} />
              Hesap Doğrulandı
            </span>
          ) : null}
          {!isAdminPreview ? (
            <button
              type="button"
              onClick={handleToggle}
              className="rounded-xl border border-indigo-200 bg-white px-3 py-1.5 font-bold text-indigo-700 hover:border-indigo-400"
            >
              {open ? "Kapat" : creatorProfile.socialVerified ? "Tekrar Kontrol Et" : "Hesabı Doğrula"}
            </button>
          ) : null}
        </div>
      </div>

      {open ? (
        <div className="mt-3 space-y-3 border-t border-slate-200 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3">
            <div>
              <p className="text-[11px] font-bold text-indigo-950">
                1. Adım: Bu doğrulama kodunu {platform} biyografinize veya YouTube kanal açıklamanıza ekleyin
              </p>
              <p className="mt-1 font-mono text-sm font-black tracking-wider text-indigo-700">
                {codeLoading ? "Kod hazırlanıyor..." : code || "—"}
              </p>
            </div>
            {code ? (
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-white px-3 py-1.5 font-bold text-indigo-800 hover:bg-indigo-100"
              >
                <Copy size={12} />
                {copied ? "Kopyalandı ✓" : "Kodu Kopyala"}
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <select
              value={platform}
              onChange={(e) =>
                handlePlatformChange(e.target.value as VerifiablePlatform)
              }
              aria-label="Doğrulanacak Platform"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold sm:col-span-3"
            >
              <option value="INSTAGRAM">Instagram</option>
              <option value="TIKTOK">TikTok</option>
              <option value="YOUTUBE">YouTube</option>
            </select>

            <input
              type="url"
              value={profileUrl}
              onChange={(e) => setProfileUrl(e.target.value)}
              placeholder={
                platform === "YOUTUBE"
                  ? "https://www.youtube.com/@kanaliniz"
                  : platform === "TIKTOK"
                    ? "https://www.tiktok.com/@kullaniciadi"
                    : "https://www.instagram.com/kullaniciadi/"
              }
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 sm:col-span-6"
            />

            <button
              type="button"
              disabled={verifying || !code}
              onClick={() => void handleVerifySubmit()}
              className="rounded-xl bg-emerald-600 px-3 py-2 font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50 sm:col-span-3"
            >
              {verifying ? "Kontrol Ediliyor..." : "2. Adım: Doğrula"}
            </button>
          </div>

          <p className="text-[11px] text-slate-500">
            Doğrulama tamamlandıktan sonra kodu biyografinizden kaldırabilirsiniz. Platform erişimi kısıtlıysa Süperadmin ekibimiz panelden onay verebilir.
          </p>

          {statusMsg ? (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 font-bold text-emerald-800">
              ✓ {statusMsg}
            </p>
          ) : null}
          {errorMsg ? (
            <p
              role="alert"
              className="rounded-xl bg-amber-50 px-3 py-2 font-semibold text-amber-900"
            >
              {errorMsg}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
