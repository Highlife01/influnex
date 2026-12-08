"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import {
  getInfluNexAuth,
  getInfluNexFirestore,
  getInfluNexGoogleProvider,
} from "@/lib/firebase/client";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import { isSuperAdminEmail } from "@/lib/auth/roles";
import {
  normalizePhoneNumber,
  PHONE_VALIDATION_ERROR_TR,
} from "@/lib/contact/phone";
import { buildInstagramProfileUrlFromInput } from "@/lib/social/creatorSocialLinks";
import type { UserRole } from "@/lib/types/domain";
import { INITIAL_CATEGORIES, INITIAL_CITIES } from "@/lib/data/catalog";
import { UserRegistrationSchema } from "@/lib/validators/schemas";

type AccountRole = Extract<UserRole, "ADVERTISER" | "CREATOR">;

interface GoogleRoleAuthProps {
  locale: string;
  mode: "login" | "register";
  initialRole: AccountRole;
}

const roleOptions: {
  id: AccountRole;
  title: string;
  description: string;
  badge: string;
  icon: typeof BriefcaseBusiness;
}[] = [
  {
    id: "CREATOR",
    title: "Influencer / UGC Üreticisiyim",
    description:
      "Ücretsiz profil aç, paket fiyatını belirle ve tamamlanan işlerden %85 net kazanç elde et.",
    badge: "%85 Net Üretici Payı • Ücretsiz",
    icon: Sparkles,
  },
  {
    id: "ADVERTISER",
    title: "Marka / Reklamverenim",
    description:
      "Influencer ve UGC üreticilerini keşfet, ücretsiz kampanya ilanı aç ve güvenle çalış.",
    badge: "%0 Üyelik & İlan Ücreti",
    icon: BriefcaseBusiness,
  },
];

function slugifyHandle(raw: string, fallbackUid: string): string {
  const trMap: Record<string, string> = {
    ç: "c",
    ğ: "g",
    ı: "i",
    ö: "o",
    ş: "s",
    ü: "u",
  };
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[çğıöşü]/g, (ch) => trMap[ch] || ch)
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (cleaned.length >= 3) return cleaned.slice(0, 40);
  return `creator-${fallbackUid.slice(0, 8).toLowerCase()}`;
}

function firebaseErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String(error.code);
    if (code === "auth/popup-closed-by-user") return "Giriş penceresi kapatıldı.";
    if (code === "auth/popup-blocked") {
      return "Tarayıcınız giriş penceresini engelledi. Açılır pencerelere izin verip tekrar deneyin.";
    }
    if (code === "auth/unauthorized-domain") {
      return "Bu adres Firebase Authentication yetkili alan adlarına eklenmemiş.";
    }
    if (code === "auth/operation-not-allowed") {
      return "Bu giriş yöntemi şu anda aktif değil.";
    }
    if (code === "auth/email-already-in-use") {
      return "Bu e-posta adresiyle daha önce hesap oluşturulmuş. 'Giriş Yap' sekmesinden giriş yapabilirsiniz.";
    }
    if (code === "auth/weak-password") {
      return "Şifreniz en az 6 karakter uzunluğunda olmalıdır.";
    }
    if (
      code === "auth/invalid-credential" ||
      code === "auth/wrong-password" ||
      code === "auth/user-not-found"
    ) {
      return "E-posta adresi veya şifre hatalı.";
    }
    if (code === "auth/too-many-requests") {
      return "Çok fazla deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.";
    }
  }
  return error instanceof Error
    ? error.message
    : "İşlem sırasında beklenmeyen bir hata oluştu.";
}

async function ensureStarterCreatorProfile(params: {
  uid: string;
  displayName: string;
  email: string;
  socialHandle: string;
  citySlug: string;
  primaryCategory: string;
  creatorMode: string;
}) {
  const db = getInfluNexFirestore();
  const profileRef = doc(db, "influnex_publicCreatorProfiles", params.uid);
  const existing = await getDoc(profileRef).catch(() => null);
  if (existing?.exists()) return;

  const cityObj = INITIAL_CITIES.find((c) => c.slug === params.citySlug);
  const catObj = INITIAL_CATEGORIES.find(
    (c) => c.slugTr === params.primaryCategory
  );
  const cityNameTr = cityObj?.nameTr || "İstanbul";
  const catNameTr = catObj?.nameTr || "Güzellik & Kozmetik";
  const username = slugifyHandle(
    params.socialHandle || params.displayName || params.email.split("@")[0] || "",
    params.uid
  );
  const primaryPlatform =
    params.creatorMode === "UGC_ONLY" ? "UGC" : "INSTAGRAM";
  const socialProfileUrl = buildInstagramProfileUrlFromInput(params.socialHandle);

  await setDoc(
    profileRef,
    {
      id: params.uid,
      tenantId: INFLUNEX_TENANT_ID,
      username,
      displayName: params.displayName.trim() || "Kurucu İçerik Üreticisi",
      citySlug: cityObj?.slug || "istanbul",
      cityNameTr,
      categorySlugs: [catObj?.slugTr || "guzellik"],
      platforms:
        params.creatorMode === "INFLUENCER_AND_UGC"
          ? ["INSTAGRAM", "UGC"]
          : [primaryPlatform],
      primaryPlatform,
      totalFollowers: 0,
      averageEngagementRate: 0,
      startingPriceMinorUnits: 0,
      averageDeliveryDays: 0,
      averageRating: null,
      metricVerificationSource: "USER_DECLARED",
      headlineTr: `${cityNameTr} ${catNameTr} İçerik Üreticisi`,
      bioTr: `${params.displayName.trim() || username} — ${cityNameTr} merkezli ${catNameTr} içerik üreticisi.`,
      ...(socialProfileUrl ? { socialProfileUrl } : {}),
      offersUgc: params.creatorMode !== "INFLUENCER_ONLY",
      status: "APPROVED",
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  ).catch(() => undefined);
}

export function GoogleRoleAuth({
  locale,
  mode,
  initialRole,
}: GoogleRoleAuthProps) {
  const router = useRouter();
  const [role, setRole] = useState<AccountRole>(initialRole);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [resetNotice, setResetNotice] = useState("");

  const [displayName, setDisplayName] = useState("");
  const [socialHandle, setSocialHandle] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [citySlug, setCitySlug] = useState("istanbul");
  const [primaryCategory, setPrimaryCategory] = useState("guzellik");
  const [creatorMode, setCreatorMode] = useState<
    "INFLUENCER_AND_UGC" | "INFLUENCER_ONLY" | "UGC_ONLY"
  >("INFLUENCER_AND_UGC");
  const [birthYear, setBirthYear] = useState<number>(1999);

  async function handleGoogleSignIn() {
    setBusy(true);
    setErrorMessage("");
    setResetNotice("");

    const rawPhone = phone.trim();
    const normalizedPhone = rawPhone ? normalizePhoneNumber(rawPhone) : null;
    if (rawPhone && !normalizedPhone) {
      setErrorMessage(PHONE_VALIDATION_ERROR_TR);
      setBusy(false);
      return;
    }

    try {
      const credential = await signInWithPopup(
        getInfluNexAuth(),
        getInfluNexGoogleProvider()
      );
      const idToken = await credential.user.getIdToken();
      const userEmail = credential.user.email?.trim().toLowerCase() || "";
      const isSuperAdmin = isSuperAdminEmail(userEmail);

      const response = await fetch("/api/auth/profile", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
          "x-influnex-locale": locale,
        },
        body: JSON.stringify({
          role,
          ...(normalizedPhone ? { phone: normalizedPhone } : {}),
        }),
      }).catch(() => null);

      let resolvedRole: UserRole = isSuperAdmin ? "ADMIN" : role;
      let destination = isSuperAdmin
        ? `/${locale}/yonetim`
        : role === "CREATOR"
          ? `/${locale}/yayinci/panel`
          : `/${locale}/reklamveren/panel`;

      if (response && response.ok) {
        const result = (await response.json()) as {
          role?: UserRole;
          dashboardPath?: string;
        };
        if (result.role) resolvedRole = result.role;
        if (result.dashboardPath) destination = result.dashboardPath;
        await credential.user.getIdToken(true);
      } else if (!isSuperAdmin) {
        // Fallback: guarantee influnex_users doc exists even if server sync hiccups
        const db = getInfluNexFirestore();
        const now = new Date().toISOString();
        await setDoc(
          doc(db, "influnex_users", credential.user.uid),
          {
            uid: credential.user.uid,
            tenantId: INFLUNEX_TENANT_ID,
            role,
            email: userEmail,
            displayName: credential.user.displayName || "",
            ...(normalizedPhone ? { phone: normalizedPhone } : {}),
            citySlug,
            primaryCategory,
            creatorMode: role === "CREATOR" ? creatorMode : null,
            createdAt: now,
            updatedAt: now,
          },
          { merge: true }
        ).catch(() => undefined);
      }

      if (resolvedRole === "CREATOR") {
        await ensureStarterCreatorProfile({
          uid: credential.user.uid,
          displayName: credential.user.displayName || userEmail.split("@")[0] || "",
          email: userEmail,
          socialHandle,
          citySlug,
          primaryCategory,
          creatorMode,
        });
      }

      router.replace(destination);
      router.refresh();
    } catch (error) {
      const errorCode =
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : "";
      setErrorMessage(
        errorCode.startsWith("auth/")
          ? firebaseErrorMessage(error)
          : error instanceof Error
            ? error.message
            : "Giriş sırasında beklenmeyen bir hata oluştu."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordReset() {
    setErrorMessage("");
    setResetNotice("");
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      setErrorMessage(
        "Şifre sıfırlama bağlantısı için önce yukarıya e-posta adresinizi yazın."
      );
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(getInfluNexAuth(), normalizedEmail);
      setResetNotice(
        `${normalizedEmail} adresine şifre sıfırlama bağlantısı gönderildi. Gelen kutunuzu ve spam klasörünü kontrol edin.`
      );
    } catch (error) {
      setErrorMessage(firebaseErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailPasswordAuth(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage("");
    setResetNotice("");

    const normalizedEmail = email.trim().toLowerCase();

    if (isSuperAdminEmail(normalizedEmail)) {
      setErrorMessage(
        'Süperadmin erişimi için yukarıdaki "Google ile devam et" butonunu kullanın.'
      );
      return;
    }

    if (!normalizedEmail.includes("@")) {
      setErrorMessage("Lütfen geçerli bir e-posta adresi girin.");
      return;
    }
    if (password.length < 6) {
      setErrorMessage("Lütfen en az 6 karakterli şifrenizi girin.");
      return;
    }

    setBusy(true);
    try {
      const auth = getInfluNexAuth();
      const db = getInfluNexFirestore();

      if (mode === "login") {
        const credential = await signInWithEmailAndPassword(
          auth,
          normalizedEmail,
          password
        );
        const idToken = await credential.user.getIdToken();
        const res = await fetch("/api/auth/profile", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
            "x-influnex-locale": locale,
          },
          body: JSON.stringify({ role }),
        }).catch(() => null);
        if (res?.ok) {
          const payload = (await res.json()) as { dashboardPath?: string };
          await credential.user.getIdToken(true);
          router.replace(
            payload.dashboardPath ||
              (role === "CREATOR"
                ? `/${locale}/yayinci/panel`
                : `/${locale}/reklamveren/panel`)
          );
          router.refresh();
          return;
        }

        const userSnap = await getDoc(
          doc(db, "influnex_users", credential.user.uid)
        ).catch(() => null);
        const storedRole = userSnap?.data()?.role as string | undefined;
        const effectiveRole =
          storedRole === "CREATOR" || storedRole === "ADVERTISER"
            ? storedRole
            : role;

        router.replace(
          effectiveRole === "CREATOR"
            ? `/${locale}/yayinci/panel`
            : `/${locale}/reklamveren/panel`
        );
        router.refresh();
        return;
      }

      const parsed = UserRegistrationSchema.safeParse({
        email: normalizedEmail,
        displayName,
        role,
        phone: phone.trim(),
        birthYear: role === "CREATOR" ? Number(birthYear) : undefined,
        acceptedTermsVersion: "v1.1",
      });

      if (!parsed.success) {
        setErrorMessage(
          parsed.error.issues[0]?.message ||
            "Lütfen zorunlu alanları kontrol edin."
        );
        return;
      }

      const normalizedPhone = normalizePhoneNumber(phone);
      if (!normalizedPhone) {
        setErrorMessage(PHONE_VALIDATION_ERROR_TR);
        return;
      }

      let credential;
      try {
        credential = await createUserWithEmailAndPassword(
          auth,
          normalizedEmail,
          password
        );
      } catch (createError) {
        const createCode =
          typeof createError === "object" &&
          createError !== null &&
          "code" in createError
            ? String(createError.code)
            : "";
        // Auth user can exist while the screen still showed an error (profile
        // write failed after createUser). Same password means the account is
        // theirs — finish onboarding instead of dead-ending.
        if (createCode !== "auth/email-already-in-use") throw createError;
        try {
          credential = await signInWithEmailAndPassword(
            auth,
            normalizedEmail,
            password
          );
        } catch {
          setErrorMessage(
            "Bu e-posta ile hesap zaten açılmış. Şifreniz buysa Giriş Yap'ı kullanın. Değilse giriş ekranındaki 'Şifremi unuttum' ile yeni şifre belirleyin."
          );
          return;
        }
      }

      await updateProfile(credential.user, {
        displayName: displayName.trim(),
      }).catch(() => undefined);
      await credential.user.getIdToken(true).catch(() => undefined);

      const now = new Date().toISOString();
      const userRef = doc(db, "influnex_users", credential.user.uid);
      const existingUser = await getDoc(userRef).catch(() => null);
      const storedRole = existingUser?.data()?.role;
      const panelRole =
        storedRole === "CREATOR" || storedRole === "ADVERTISER"
          ? storedRole
          : role;
      const userPayload = {
        uid: credential.user.uid,
        tenantId: INFLUNEX_TENANT_ID,
        role: panelRole,
        email: normalizedEmail,
        displayName: displayName.trim(),
        socialHandle: socialHandle.trim(),
        phone: normalizedPhone,
        citySlug,
        primaryCategory,
        creatorMode: panelRole === "CREATOR" ? creatorMode : null,
        birthYear: panelRole === "CREATOR" ? Number(birthYear) : null,
        ...(existingUser?.exists() ? {} : { createdAt: now }),
        updatedAt: now,
      };

      let profileWriteError: unknown = null;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          if (attempt > 0) {
            await credential.user.getIdToken(true);
          }
          await setDoc(userRef, userPayload, { merge: true });
          profileWriteError = null;
          break;
        } catch (writeError) {
          profileWriteError = writeError;
        }
      }

      if (panelRole === "CREATOR") {
        await ensureStarterCreatorProfile({
          uid: credential.user.uid,
          displayName: displayName.trim(),
          email: normalizedEmail,
          socialHandle,
          citySlug,
          primaryCategory,
          creatorMode,
        });
      }

      void sendEmailVerification(credential.user).catch(() => undefined);

      // Server write survives a client Firestore rules hiccup. Welcome mail is
      // idempotent, so a second call will not send a duplicate.
      try {
        const idToken = await credential.user.getIdToken();
        const onboardBody = JSON.stringify({
          role: panelRole,
          displayName: displayName.trim(),
          socialHandle: socialHandle.trim(),
          phone: normalizedPhone,
          citySlug,
          primaryCategory,
          creatorMode: panelRole === "CREATOR" ? creatorMode : undefined,
          birthYear: panelRole === "CREATOR" ? Number(birthYear) : undefined,
          locale: locale === "en" ? "en" : "tr",
        });
        const profileResponse = await fetch("/api/auth/profile", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
            "x-influnex-locale": locale,
          },
          body: onboardBody,
        }).catch(() => null);

        if (!profileResponse?.ok) {
          void fetch("/api/auth/welcome", {
            method: "POST",
            keepalive: true,
            headers: {
              Authorization: `Bearer ${idToken}`,
              "Content-Type": "application/json",
              "x-influnex-locale": locale,
            },
            body: onboardBody,
          }).catch(() => undefined);
        }
      } catch {
        // Account already exists in Auth. Do not block the panel redirect.
      }

      if (profileWriteError) {
        console.warn(
          "[SIGNUP_CLIENT_PROFILE_WRITE_FAILED]",
          profileWriteError
        );
      }

      const destination =
        panelRole === "CREATOR"
          ? `/${locale}/yayinci/panel`
          : `/${locale}/reklamveren/panel`;
      router.replace(destination);
      router.refresh();
    } catch (error) {
      setErrorMessage(firebaseErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-9">
      {/* Clear Login / Register Switcher */}
      <div className="mb-6 flex items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
          <Link
            href={`/${locale}/kayit?role=${role}`}
            className={`rounded-lg px-4 py-2 transition ${
              mode === "register"
                ? "bg-white text-slate-950 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Ücretsiz Kayıt Ol
          </Link>
          <Link
            href={`/${locale}/giris`}
            className={`rounded-lg px-4 py-2 transition ${
              mode === "login"
                ? "bg-white text-slate-950 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Giriş Yap
          </Link>
        </div>

        <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 sm:inline-flex">
          <ShieldCheck size={14} />
          Ücretsiz Üyelik • Aidat Yok
        </span>
      </div>

      <div className="mb-6">
        <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
          {mode === "register"
            ? "1 Dakikada Ücretsiz Katıl"
            : "Hesabına Giriş Yap"}
        </h1>
        <p className="mt-1.5 text-sm leading-6 text-slate-600">
          {mode === "register"
            ? "Önce hesap türünü seç, Google ile tek tıkla ya da e-posta ile hemen paneline geç."
            : "Kayıtlı Google hesabın veya e-posta adresinle doğrudan paneline devam et."}
        </p>
      </div>

      {/* Role Selector Cards */}
      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        {roleOptions.map(({ id, title, description, badge, icon: Icon }) => {
          const selected = role === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setRole(id)}
              aria-pressed={selected}
              className={`flex w-full flex-col justify-between rounded-2xl border p-4 text-left transition ${
                selected
                  ? id === "CREATOR"
                    ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                    : "border-indigo-600 bg-indigo-50/80 ring-1 ring-indigo-600"
                  : "border-slate-200 hover:border-slate-400"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-indigo-700 shadow-sm">
                    <Icon size={18} />
                  </span>
                  {selected ? (
                    <Check
                      className={`shrink-0 ${id === "CREATOR" ? "text-emerald-700" : "text-indigo-700"}`}
                      size={18}
                    />
                  ) : null}
                </div>
                <span className="mt-2.5 block text-sm font-bold text-slate-950">
                  {title}
                </span>
                <span className="mt-1 block text-xs leading-5 text-slate-600">
                  {description}
                </span>
              </div>
              <span className="mt-3 inline-block w-fit rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-slate-800 shadow-2xs">
                {badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* Primary Option 1: One-Click Google OAuth */}
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={busy}
        className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 shadow-2xs transition hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
      >
        {busy ? (
          <LoaderCircle className="animate-spin" size={19} />
        ) : (
          <GoogleAuthProviderIcon />
        )}
        {busy
          ? "Google hesabı doğrulanıyor…"
          : mode === "register"
            ? "Google ile Hızlı Kayıt Ol"
            : "Google ile Giriş Yap"}
        {!busy ? <ArrowRight size={17} /> : null}
      </button>

      <div className="my-5 flex items-center gap-3 text-xs font-semibold text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        <span>veya e-posta ile devam et</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      {/* Option 2: Direct Email & Password */}
      <form onSubmit={handleEmailPasswordAuth} className="space-y-4">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {mode === "register" ? (
            <div>
              <label
                htmlFor="onboard-name"
                className="block text-xs font-bold text-slate-700"
              >
                {role === "ADVERTISER"
                  ? "Marka / Şirket Adı"
                  : "Ad Soyad / Kanal Adı"}
              </label>
              <input
                id="onboard-name"
                type="text"
                required={!isSuperAdminEmail(email)}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={
                  role === "ADVERTISER"
                    ? "Örn: Anadolu Kozmetik"
                    : "Örn: Ayşe Yılmaz"
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          ) : null}

          {mode === "register" && role === "CREATOR" ? (
            <div>
              <label
                htmlFor="onboard-handle"
                className="block text-xs font-bold text-slate-700"
              >
                Instagram / YouTube Kullanıcı Adı{" "}
                <span className="font-normal text-slate-400">(İsteğe bağlı)</span>
              </label>
              <input
                id="onboard-handle"
                type="text"
                value={socialHandle}
                onChange={(e) => setSocialHandle(e.target.value)}
                placeholder="Örn: @ayseyilmaz"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          ) : null}

          {mode === "register" && !isSuperAdminEmail(email) ? (
            <div>
              <label
                htmlFor="onboard-phone"
                className="block text-xs font-bold text-slate-700"
              >
                Telefon Numarası{" "}
                <span className="font-semibold text-emerald-700">
                  (Gizli • Sadece Süperadmin)
                </span>
              </label>
              <input
                id="onboard-phone"
                type="tel"
                required={!isSuperAdminEmail(email)}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Örn: 0551 454 94 32"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <span className="mt-1 block text-[11px] text-slate-500">
                Kamuya açık vitrinde paylaşılmaz; yalnızca Süperadmin ekibi görür.
              </span>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="onboard-email"
              className="block text-xs font-bold text-slate-700"
            >
              E-Posta Adresi
            </label>
            <input
              id="onboard-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ornek@gmail.com"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div
            className={
              mode === "register" && role === "CREATOR" ? "sm:col-span-2" : ""
            }
          >
            <div className="flex items-center justify-between">
              <label
                htmlFor="onboard-password"
                className="block text-xs font-bold text-slate-700"
              >
                Şifre (En az 6 karakter)
              </label>
              {mode === "login" ? (
                <button
                  type="button"
                  onClick={handlePasswordReset}
                  className="text-[11px] font-bold text-indigo-600 hover:underline"
                >
                  Şifremi unuttum
                </button>
              ) : null}
            </div>
            <input
              id="onboard-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        {mode === "register" && !isSuperAdminEmail(email) ? (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="onboard-city"
                className="block text-xs font-bold text-slate-700"
              >
                Şehir
              </label>
              <select
                id="onboard-city"
                value={citySlug}
                onChange={(e) => setCitySlug(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                {INITIAL_CITIES.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.nameTr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="onboard-category"
                className="block text-xs font-bold text-slate-700"
              >
                {role === "ADVERTISER" ? "Sektör" : "Ana Kategori"}
              </label>
              <select
                id="onboard-category"
                value={primaryCategory}
                onChange={(e) => setPrimaryCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                {INITIAL_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.slugTr}>
                    {cat.nameTr}
                  </option>
                ))}
              </select>
            </div>

            {role === "CREATOR" ? (
              <>
                <div>
                  <label
                    htmlFor="onboard-creator-mode"
                    className="block text-xs font-bold text-slate-700"
                  >
                    Çalışma Şekli
                  </label>
                  <select
                    id="onboard-creator-mode"
                    value={creatorMode}
                    onChange={(e) =>
                      setCreatorMode(
                        e.target.value as
                          | "INFLUENCER_AND_UGC"
                          | "INFLUENCER_ONLY"
                          | "UGC_ONLY"
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  >
                    <option value="INFLUENCER_AND_UGC">
                      Hem Influencer Hem UGC Video
                    </option>
                    <option value="INFLUENCER_ONLY">
                      Yalnızca Kendi Hesabımda Paylaşım
                    </option>
                    <option value="UGC_ONLY">
                      Yalnızca Marka İçin UGC Video
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="onboard-birth-year"
                    className="block text-xs font-bold text-slate-700"
                  >
                    Doğum Yılı (18+ Zorunlu)
                  </label>
                  <input
                    id="onboard-birth-year"
                    type="number"
                    min={1940}
                    max={2008}
                    required
                    value={birthYear}
                    onChange={(e) => setBirthYear(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white shadow-xs transition disabled:opacity-60 ${
            role === "CREATOR" && mode === "register"
              ? "bg-emerald-600 hover:bg-emerald-700"
              : "bg-indigo-600 hover:bg-indigo-700"
          }`}
        >
          {busy ? (
            <LoaderCircle className="animate-spin" size={18} />
          ) : (
            <UserPlus size={18} />
          )}
          {busy
            ? "İşleniyor…"
            : mode === "login"
              ? "Hesabıma Giriş Yap"
              : role === "ADVERTISER"
                ? "Ücretsiz Marka Hesabı Aç & Panele Geç"
                : "Ücretsiz Influencer Hesabı Aç & Panele Geç"}
        </button>
      </form>

      {resetNotice ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900"
        >
          ✓ {resetNotice}
        </p>
      ) : null}

      {errorMessage ? (
        <p
          className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800"
          role="alert"
        >
          {errorMessage}
        </p>
      ) : null}

      <p className="mt-5 text-center text-xs leading-5 text-slate-500">
        Devam ederek{" "}
        <Link
          href={`/${locale}/hukuki/kullanim-kosullari`}
          className="underline hover:text-indigo-600"
        >
          Kullanım Koşulları
        </Link>{" "}
        ve{" "}
        <Link
          href={`/${locale}/hukuki/kvkk-aydinlatma-metni`}
          className="underline hover:text-indigo-600"
        >
          KVKK Aydınlatma Metni
        </Link>{" "}
        hükümlerini kabul etmiş olursunuz.
      </p>
    </section>
  );
}

function GoogleAuthProviderIcon() {
  return (
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 48 48">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.27 5.47-4.76 7.16l7.73 6C44.42 38.05 46.98 31.95 46.98 24.55Z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.75-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.91-5.82l-7.73-6c-2.14 1.44-4.89 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C14.62 42.62 14.62 48 24 48Z"
      />
    </svg>
  );
}
