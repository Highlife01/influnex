"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Crown, LayoutDashboard, LogOut } from "lucide-react";
import { isSuperAdminEmail } from "@/lib/auth/roles";
import {
  AUTH_SESSION_HINT_KEY,
  clearAuthSessionHint,
  hasLikelyFirebaseSession,
  markAuthSessionHint,
} from "@/lib/client/authSessionHint";
import { DICTIONARY } from "@/lib/i18n/dictionary";
import { localizedPath } from "@/lib/i18n/paths";
import type { SupportedLocale } from "@/lib/types/domain";

export interface ActiveInfluNexSession {
  email: string;
  displayName: string;
  role: "ADMIN" | "CREATOR" | "ADVERTISER";
  isSuperAdmin: boolean;
}

export function NavbarAuthActions({ locale }: { locale: SupportedLocale }) {
  const t = DICTIONARY[locale];
  const [session, setSession] = useState<ActiveInfluNexSession | null>(null);
  const [verifiedSuperAdmin, setVerifiedSuperAdmin] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | null = null;
    let listenerStarted = false;

    async function ensureAuthListener() {
      if (listenerStarted || cancelled) return;
      listenerStarted = true;
      try {
        const [{ onAuthStateChanged }, { getInfluNexAuth }] =
          await Promise.all([
            import("firebase/auth"),
            import("@/lib/firebase/authClient"),
          ]);
        if (cancelled) return;
        const auth = getInfluNexAuth();
        unsub = onAuthStateChanged(auth, async (fbUser) => {
          if (cancelled) return;
          if (!fbUser?.email) {
            clearAuthSessionHint();
            setVerifiedSuperAdmin(false);
            setSession(null);
            return;
          }

          markAuthSessionHint();
          const superMatch = isSuperAdminEmail(fbUser.email);
          let resolvedRole: ActiveInfluNexSession["role"] = superMatch
            ? "ADMIN"
            : "ADVERTISER";

          if (!superMatch) {
            let claimResolved = false;
            try {
              const token = await fbUser.getIdTokenResult();
              const claimRole = token.claims.role;
              if (claimRole === "ADMIN") {
                resolvedRole = "ADMIN";
                claimResolved = true;
              } else if (claimRole === "CREATOR") {
                resolvedRole = "CREATOR";
                claimResolved = true;
              } else if (claimRole === "ADVERTISER") {
                resolvedRole = "ADVERTISER";
                claimResolved = true;
              }
            } catch {
              // fall through to Firestore profile lookup
            }

            if (!claimResolved) {
              try {
                const [{ doc, getDoc }, { getInfluNexFirestore }] =
                  await Promise.all([
                    import("firebase/firestore"),
                    import("@/lib/firebase/client"),
                  ]);
                const userSnap = await getDoc(
                  doc(getInfluNexFirestore(), "influnex_users", fbUser.uid)
                );
                const storedRole = userSnap.data()?.role;
                if (storedRole === "CREATOR" || storedRole === "ADVERTISER") {
                  resolvedRole = storedRole;
                }
              } catch {
                // keep safe default
              }
            }
          }

          if (cancelled) return;
          setVerifiedSuperAdmin(superMatch || resolvedRole === "ADMIN");
          setSession({
            email: fbUser.email,
            displayName:
              fbUser.displayName || (superMatch ? "Süperadmin" : fbUser.email),
            role: resolvedRole,
            isSuperAdmin: superMatch,
          });
        });
      } catch {
        listenerStarted = false;
      }
    }

    void hasLikelyFirebaseSession().then((hasSession) => {
      if (!cancelled && hasSession) {
        void ensureAuthListener();
      }
    });

    function handleStorageChange(event: StorageEvent) {
      if (event.key === AUTH_SESSION_HINT_KEY && event.newValue === "1") {
        void ensureAuthListener();
      }
    }

    window.addEventListener("storage", handleStorageChange);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", handleStorageChange);
      unsub?.();
    };
  }, []);

  async function handleLogout() {
    clearAuthSessionHint();
    try {
      const [{ signOut }, { getInfluNexAuth }] = await Promise.all([
        import("firebase/auth"),
        import("@/lib/firebase/authClient"),
      ]);
      await signOut(getInfluNexAuth());
    } catch {
      // ignore
    }
    setVerifiedSuperAdmin(false);
    setSession(null);
    window.location.href = `/${locale}/giris`;
  }

  const loginHref = localizedPath(locale, "login");
  const signupHref = localizedPath(locale, "signup");

  if (verifiedSuperAdmin && session && isSuperAdminEmail(session.email)) {
    return (
      <div className="flex items-center gap-2">
        <details className="relative">
          <summary className="flex list-none cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-indigo-950 via-indigo-900 to-emerald-900 px-2.5 py-1.5 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95 sm:px-3.5 sm:py-2">
            <Crown size={14} className="text-amber-300" />
            <span>Süperadmin</span>
            <span className="hidden text-[11px] font-normal text-emerald-300 2xl:inline">
              ({session.email})
            </span>
          </summary>
          <div className="absolute right-0 top-11 z-50 w-72 rounded-2xl border border-slate-200 bg-white p-2.5 text-xs shadow-2xl">
            <div className="mb-2 rounded-xl bg-slate-950 p-3 text-white">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                👑 Tam Yetkili Süperadmin
              </span>
              <p className="mt-1 truncate font-bold">{session.displayName}</p>
              <p className="truncate text-[11px] text-slate-300">
                {session.email}
              </p>
            </div>
            <div className="grid gap-1 font-semibold text-slate-700">
              <Link
                href={`/${locale}/yonetim`}
                className="flex items-center justify-between rounded-xl bg-indigo-50 px-3 py-2 font-bold text-indigo-900 hover:bg-indigo-100"
              >
                <span>1. Süperadmin Komuta Merkezi</span>
                <span>→</span>
              </Link>
              <Link
                href={`/${locale}/admin`}
                className="flex items-center justify-between rounded-xl px-3 py-2 hover:bg-slate-100"
              >
                <span>2. Muhasebe, Üreticiler & SEO</span>
                <span>→</span>
              </Link>
              <Link
                href={`/${locale}/yayinci/panel`}
                rel="nofollow"
                className="flex items-center justify-between rounded-xl px-3 py-2 hover:bg-slate-100"
              >
                <span>3. Influencer / Yayıncı Paneli</span>
                <span>→</span>
              </Link>
              <Link
                href={`/${locale}/reklamveren/panel`}
                rel="nofollow"
                className="flex items-center justify-between rounded-xl px-3 py-2 hover:bg-slate-100"
              >
                <span>4. Reklamveren / Marka Paneli</span>
                <span>→</span>
              </Link>
              <Link
                href={`/${locale}/panel`}
                rel="nofollow"
                className="flex items-center justify-between rounded-xl px-3 py-2 hover:bg-slate-100"
              >
                <span>5. 15 Durumlu Sipariş & Bloke Odası</span>
                <span>→</span>
              </Link>
              <Link
                href={`/${locale}/influencer/turkiye`}
                className="flex items-center justify-between rounded-xl px-3 py-2 hover:bg-slate-100"
              >
                <span>6. Türkiye 81 İl SEO Rehberi</span>
                <span>→</span>
              </Link>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 font-bold text-red-600 hover:bg-red-50"
            >
              <LogOut size={14} />
              Çıkış Yap
            </button>
          </div>
        </details>
      </div>
    );
  }

  if (session) {
    const targetHref =
      session.role === "CREATOR"
        ? `/${locale}/yayinci/panel`
        : `/${locale}/reklamveren/panel`;
    return (
      <div className="flex items-center gap-2">
        <Link
          href={targetHref}
          rel="nofollow"
          className="inline-flex max-w-[116px] items-center gap-1.5 truncate rounded-xl bg-indigo-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 sm:max-w-none sm:px-3.5 sm:py-2"
        >
          <LayoutDashboard size={14} className="shrink-0" />
          <span className="truncate">
            Panelim ({session.displayName.split(" ")[0]})
          </span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
          title="Çıkış Yap"
        >
          <LogOut size={15} />
        </button>
      </div>
    );
  }

  return (
    <>
      <Link
        href={loginHref}
        className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 md:inline-block"
      >
        {t.nav.login}
      </Link>
      <Link
        href={signupHref}
        className="whitespace-nowrap rounded-xl bg-indigo-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:bg-indigo-700 sm:px-4 sm:py-2 sm:text-sm"
      >
        {t.nav.joinFree}
      </Link>
    </>
  );
}
