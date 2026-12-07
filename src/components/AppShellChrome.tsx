"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

const FULL_PAGE_DASHBOARD_RE =
  /^\/(tr|en)\/(yonetim|admin|panel|yayinci\/panel|reklamveren\/panel)(\/|$)/;

interface AppShellChromeProps {
  navbar: ReactNode;
  footer: ReactNode;
  children: ReactNode;
  skipLabel: string;
}

export function AppShellChrome({
  navbar,
  footer,
  children,
  skipLabel,
}: AppShellChromeProps) {
  const pathname = usePathname() || "";
  const isFullPageDashboard = FULL_PAGE_DASHBOARD_RE.test(pathname);

  if (isFullPageDashboard) {
    return (
      <div className="min-h-screen w-full bg-slate-100 text-slate-900">
        {children}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-lg bg-[#c9ff5b] px-4 py-3 font-semibold text-[#171a15] focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5c7525]"
      >
        {skipLabel}
      </a>
      {navbar}
      <main id="main-content" className="flex-1">
        {children}
      </main>
      {footer}
    </div>
  );
}
