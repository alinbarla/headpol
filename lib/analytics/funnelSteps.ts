/**
 * Cookieless booking-funnel counters: the steps and the payload rules shared by
 * the browser helper and the API route. Counts only (no ids, no storage), so
 * they work without Analys consent.
 */

export const FUNNEL_STEPS = [
  "booking_seen",
  "date_picked",
  "time_picked",
  "details_started",
  "submit_clicked",
  "phone_clicked",
  "chat_opened",
  "chat_message_sent",
  "callback_sent",
  "giftcard_requested",
  "quote_sent",
  "sticky_book_clicked",
] as const;

export type FunnelStep = (typeof FUNNEL_STEPS)[number];

export const FUNNEL_CHANNELS = [
  "google_ads",
  "organic_search",
  "referral",
  "direct",
] as const;

export type FunnelChannel = (typeof FUNNEL_CHANNELS)[number];

export const FUNNEL_DEVICES = ["mobile", "tablet", "desktop"] as const;
export type FunnelDevice = (typeof FUNNEL_DEVICES)[number];

const MAX_PAGE = 80;

export function isFunnelStep(value: unknown): value is FunnelStep {
  return typeof value === "string" && (FUNNEL_STEPS as readonly string[]).includes(value);
}

export function isFunnelChannel(value: unknown): value is FunnelChannel {
  return typeof value === "string" && (FUNNEL_CHANNELS as readonly string[]).includes(value);
}

export function isFunnelDevice(value: unknown): value is FunnelDevice {
  return typeof value === "string" && (FUNNEL_DEVICES as readonly string[]).includes(value);
}

/**
 * Path only, lower case, no query or hash, no trailing slash (except "/"), only
 * URL-safe characters. Returns null for anything that does not look like a
 * site path, so free text can never land in the table.
 */
export function funnelPage(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let path = raw.split(/[?#]/)[0]?.trim().toLowerCase() ?? "";
  if (!path.startsWith("/")) return null;
  if (path.length > 1) path = path.replace(/\/+$/, "");
  if (path === "") path = "/";
  if (path.length > MAX_PAGE) return null;
  if (!/^\/[a-z0-9\-/]*$/.test(path)) return null;
  return path;
}

/** Paid-click markers Google Ads adds to the landing URL. */
const PAID_PARAMS = ["gclid", "gbraid", "wbraid", "gad_source"] as const;

const SEARCH_HOST_RE =
  /(?:^|\.)(?:google|bing|yahoo|duckduckgo|baidu|yandex|ecosia|search\.brave)(?:\.[a-z.]+)?$/i;

/**
 * Channel from the landing URL's query string and document.referrer. Unlike
 * the visit beacon this also counts gbraid / wbraid / gad_source as paid.
 */
export function funnelChannel(search: string, referrer: string, siteHost: string): FunnelChannel {
  const params = new URLSearchParams(search);
  if (PAID_PARAMS.some((key) => params.get(key))) return "google_ads";
  const medium = (params.get("utm_medium") ?? "").toLowerCase();
  if (["cpc", "ppc", "paid", "paidsearch", "paid_search"].includes(medium)) return "google_ads";

  let host = "";
  try {
    host = referrer ? new URL(referrer).hostname.replace(/^www\./i, "").toLowerCase() : "";
  } catch {
    host = "";
  }
  const site = siteHost.replace(/^www\./i, "").toLowerCase();
  if (!host || host === site || host.endsWith(`.${site}`)) return "direct";
  if (SEARCH_HOST_RE.test(host) && !host.startsWith("gemini.")) return "organic_search";
  return "referral";
}
