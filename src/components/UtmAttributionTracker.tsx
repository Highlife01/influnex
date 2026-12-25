"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  buildAttributionSignature,
  extractAttributionFromLocation,
  isFirmanexAttribution,
  persistAttribution,
  UTM_SESSION_SENT_KEY,
} from "@/lib/analytics/utmAttribution";

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function UtmAttributionTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const captureAndTrack = () => {
      if (typeof window === "undefined") return;
      const currentPath = pathname || window.location.pathname || "/tr";
      const extracted = extractAttributionFromLocation({
        search: window.location.search,
        pathname: currentPath,
        referrer: typeof document !== "undefined" ? document.referrer : "",
      });
      if (!extracted) return;

      const persisted = persistAttribution(extracted);
      const signature = buildAttributionSignature(extracted);

      let sentSignatures: string[] = [];
      try {
        const raw = window.sessionStorage.getItem(UTM_SESSION_SENT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            sentSignatures = parsed.filter(
              (item): item is string => typeof item === "string"
            );
          }
        }
      } catch {
        // ignore storage restrictions
      }

      if (sentSignatures.includes(signature)) {
        return;
      }

      try {
        window.sessionStorage.setItem(
          UTM_SESSION_SENT_KEY,
          JSON.stringify([...sentSignatures.slice(-14), signature])
        );
      } catch {
        // ignore storage restrictions
      }

      const isFirmanex = isFirmanexAttribution(extracted);
      const eventParams = {
        utm_source: extracted.utmSource || "(not set)",
        utm_medium: extracted.utmMedium || "(not set)",
        utm_campaign: extracted.utmCampaign || "(not set)",
        utm_content: extracted.utmContent || "",
        utm_term: extracted.utmTerm || "",
        landing_path: extracted.landingPath || currentPath,
        referrer_host: extracted.referrerHost || "",
      };

      try {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({
          event: isFirmanex ? "firmanex_link_visit" : "utm_campaign_visit",
          ...eventParams,
        });
        if (typeof window.gtag === "function") {
          window.gtag(
            "event",
            isFirmanex ? "firmanex_link_visit" : "utm_campaign_visit",
            eventParams
          );
        }
      } catch {
        // never block user navigation if analytics globals throw
      }

      const locale = currentPath.startsWith("/en") ? "en" : "tr";
      void fetch("/api/v1/attribution/hit", {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...persisted,
          locale,
        }),
      }).catch(() => undefined);
    };

    captureAndTrack();
    window.addEventListener("popstate", captureAndTrack);
    return () => window.removeEventListener("popstate", captureAndTrack);
  }, [pathname]);

  return null;
}
