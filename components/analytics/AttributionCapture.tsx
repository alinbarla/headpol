"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { HEATMAP_PREVIEW_PARAM } from "@/lib/analytics/constants";
import {
  CONSENT_UPDATED_EVENT,
  hasFirstPartyAnalyticsConsent,
} from "@/lib/analytics/consent";
import { deviceFromViewport } from "@/lib/analytics/device";
import {
  analyticsSessionId,
  analyticsVisitorId,
  syncAnalyticsStorage,
} from "@/lib/analytics/identity";
import { parseLandingAttribution } from "@/lib/attribution/classify";
import {
  attributionForBookingPost,
  captureLandingAttribution,
} from "@/lib/attribution/storage";

function referrerPath(): string | null {
  if (!document.referrer) return null;
  try {
    return new URL(document.referrer).pathname;
  } catch {
    return null;
  }
}

function sendVisitBeacon() {
  const doc = document.documentElement;
  const visual = window.visualViewport;
  const body = JSON.stringify({
    sessionId: analyticsSessionId(),
    visitorId: analyticsVisitorId(),
    // Without Analys consent the server keeps a shortened IP only.
    consent: hasFirstPartyAnalyticsConsent(),
    page: window.location.pathname || "/",
    referrer: referrerPath(),
    viewportW: Math.max(1, Math.round(visual?.width || window.innerWidth || 1)),
    viewportH: Math.max(1, Math.round(visual?.height || window.innerHeight || 1)),
    documentH: Math.max(doc.scrollHeight, doc.offsetHeight, 1),
    device: deviceFromViewport(),
    attribution: attributionForBookingPost(),
  });

  void fetch("/api/hp/visit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {
    // Visit logging must never break the public site.
  });
}

/**
 * Captures first-touch marketing attribution (attached to a booking) and sends
 * a visit beacon per page for the Visitors / Channels pages.
 *
 * With Analys consent the visitor id and first touch are kept in browser
 * storage (30 days). Without it nothing is written to the browser: ids and
 * first touch live in memory for this tab, and the server stores a shortened
 * IP. Heatmap and typed form text are LazyHeatmapTracker's, consent only.
 */
export function AttributionCapture() {
  const pathname = usePathname();

  useEffect(() => {
    syncAnalyticsStorage();
    window.addEventListener(CONSENT_UPDATED_EVENT, syncAnalyticsStorage);
    window.addEventListener("storage", syncAnalyticsStorage);
    return () => {
      window.removeEventListener(CONSENT_UPDATED_EVENT, syncAnalyticsStorage);
      window.removeEventListener("storage", syncAnalyticsStorage);
    };
  }, []);

  useEffect(() => {
    try {
      if (
        new URLSearchParams(window.location.search).get(HEATMAP_PREVIEW_PARAM) ===
        "1"
      ) {
        return;
      }

      const siteHost = window.location.hostname;
      const input = parseLandingAttribution({
        href: window.location.href,
        referrer: document.referrer || "",
        siteHost,
      });
      captureLandingAttribution(input);
      sendVisitBeacon();
    } catch {
      // Never block the page for attribution failures.
    }
  }, [pathname]);

  return null;
}
