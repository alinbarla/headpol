import {
  existingAnalyticsSessionId,
  readAttributionRaw,
  writeAttributionRaw,
} from "@/lib/analytics/identity";
import { ATTRIBUTION_TTL_DAYS } from "@/lib/attribution/constants";
import {
  classifyAcquisition,
  isNonDirectChannel,
  type AttributionInput,
  type ClassifiedAttribution,
} from "@/lib/attribution/classify";

export type StoredAttribution = AttributionInput & {
  channel: ClassifiedAttribution["channel"];
  capturedAt: number;
};

function ttlMs(): number {
  return ATTRIBUTION_TTL_DAYS * 24 * 60 * 60 * 1000;
}

function isFresh(capturedAt: number, now = Date.now()): boolean {
  return now - capturedAt <= ttlMs();
}

export function readStoredAttribution(
  now = Date.now()
): StoredAttribution | null {
  if (typeof window === "undefined") return null;
  try {
    // localStorage with Analys consent, this tab's memory without it.
    const raw = readAttributionRaw();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAttribution;
    if (!parsed || typeof parsed.capturedAt !== "number") return null;
    if (!isFresh(parsed.capturedAt, now)) {
      writeAttributionRaw(null);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredAttribution(value: StoredAttribution): void {
  if (typeof window === "undefined") return;
  try {
    writeAttributionRaw(JSON.stringify(value));
  } catch {
    // Quota / private mode — booking still works without attribution.
  }
}

/**
 * First non-direct touch wins within the TTL.
 *
 * Any later referral must not replace the
 * original Ads / organic / referral channel captured on the first visit.
 * Direct landings never clear a stored first touch; a later non-direct touch
 * may upgrade a stored direct landing.
 */
export function captureLandingAttribution(
  input: AttributionInput,
  now = Date.now()
): StoredAttribution {
  const classified = classifyAcquisition(input);
  const existing = readStoredAttribution(now);

  if (existing && isNonDirectChannel(existing.channel)) {
    return existing;
  }

  if (existing && !isNonDirectChannel(classified.channel)) {
    return existing;
  }

  const next: StoredAttribution = {
    ...classified,
    capturedAt: now,
  };
  writeStoredAttribution(next);
  return next;
}

/** Payload shape sent with the booking POST. */
export function attributionForBookingPost(): AttributionInput | null {
  const stored = readStoredAttribution();
  if (!stored) return null;
  return {
    utmSource: stored.utmSource,
    utmMedium: stored.utmMedium,
    utmCampaign: stored.utmCampaign,
    utmContent: stored.utmContent,
    utmTerm: stored.utmTerm,
    gclid: stored.gclid,
    landingPath: stored.landingPath,
    referrerHost: stored.referrerHost,
  };
}

/** First-party analytics session id for joining bookings ↔ visitors. */
export function analyticsSessionIdForBookingPost(): string | null {
  if (typeof window === "undefined") return null;
  return existingAnalyticsSessionId();
}
