import { GA4_MEASUREMENT_ID } from "@/components/analytics/GoogleAdsCallTracking";

type Params = Record<string, string | number | boolean>;

/**
 * A site event (chat opened, callback sent, date picked, ...) for Google.
 *
 * - dataLayer push, as before, for a GTM container if one is ever published.
 * - gtag("event") to GA4 only (send_to), so the event reaches GA4 directly.
 *   GTM-5R4PWQ2N has 404'd since 2026-11-20, and gtag.js never turns plain
 *   dataLayer objects into GA4 events, so until 2026-12-08 none arrived.
 *
 * Consent Mode applies as for page_view: without Analys consent GA4 only gets
 * cookieless pings. Never put personal data in params.
 */
export function trackSiteEvent(event: string, params?: Params) {
  if (typeof window === "undefined") return;
  const w = window as unknown as {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  };
  w.dataLayer?.push({ event, ...params });
  if (typeof w.gtag === "function") {
    w.gtag("event", event, { ...params, send_to: GA4_MEASUREMENT_ID });
  }
}
