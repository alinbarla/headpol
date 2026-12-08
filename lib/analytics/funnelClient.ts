"use client";

import { funnelChannel, funnelPage, type FunnelDevice, type FunnelStep } from "@/lib/analytics/funnelSteps";

/**
 * Landing context, read once when this module first loads, kept in memory only
 * (no cookie, no storage). After a client-side navigation the query string is
 * gone, but document.referrer still names the outside site.
 */
const landing =
  typeof window === "undefined"
    ? { search: "", referrer: "" }
    : { search: window.location.search, referrer: document.referrer };

/** One count per step per page load, so re-taps don't inflate the funnel. */
const counted = new Set<string>();

function device(): FunnelDevice {
  const w = window.innerWidth;
  if (w < 768) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

export function countFunnelStep(step: FunnelStep): void {
  if (typeof window === "undefined") return;
  const page = funnelPage(window.location.pathname);
  if (!page) return;
  const key = `${page}|${step}`;
  if (counted.has(key)) return;
  counted.add(key);
  const body = JSON.stringify({
    step,
    page,
    device: device(),
    channel: funnelChannel(landing.search, landing.referrer, window.location.hostname),
  });
  try {
    const blob = new Blob([body], { type: "application/json" });
    if (navigator.sendBeacon?.("/api/analytics/funnel", blob)) return;
  } catch {
    // fall through to fetch
  }
  void fetch("/api/analytics/funnel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}
