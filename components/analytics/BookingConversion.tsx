"use client";

import { useEffect } from "react";
import {
  GA4_MEASUREMENT_ID,
  googleAdsSendTo,
} from "@/components/analytics/GoogleAdsCallTracking";

const SENT_KEY_PREFIX = "ads-booking-conversion:";

/** Swedish numbers to E.164 for enhanced conversions; null when unusable. */
export function toE164(phone: string): string | null {
  const digits = phone.replace(/[^\d+]/g, "");
  if (/^\+\d{8,15}$/.test(digits)) return digits;
  if (/^00\d{8,15}$/.test(digits)) return `+${digits.slice(2)}`;
  if (/^0\d{6,12}$/.test(digits)) return `+46${digits.slice(1)}`;
  return null;
}

/**
 * Sends the "Bokning (webb)" Google Ads conversion once per booking from the
 * confirmation page. The booking id is the transaction_id, so Google also
 * dedupes reloads; localStorage keeps us from sending them at all. Email and
 * phone go as enhanced-conversion user data (gtag hashes them, and Consent
 * Mode decides whether they leave the browser).
 */
export function BookingConversion({
  bookingId,
  amountOre,
  email,
  phone,
}: {
  bookingId: string;
  amountOre: number;
  email: string;
  phone: string;
}) {
  useEffect(() => {
    const key = `${SENT_KEY_PREFIX}${bookingId}`;
    try {
      if (localStorage.getItem(key)) return;
    } catch {
      // Storage blocked: fall back to Google's transaction_id dedupe.
    }

    const gtag = window.gtag;
    if (typeof gtag !== "function") return;

    const userData: Record<string, string> = {};
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail.includes("@")) userData.email = cleanEmail;
    const e164 = toE164(phone);
    if (e164) userData.phone_number = e164;
    if (Object.keys(userData).length > 0) gtag("set", "user_data", userData);

    gtag("event", "conversion", {
      send_to: googleAdsSendTo("booking"),
      value: Math.round(amountOre) / 100,
      currency: "SEK",
      transaction_id: bookingId,
    });
    // GA4 key event "purchase" for the same booking.
    gtag("event", "purchase", {
      send_to: GA4_MEASUREMENT_ID,
      value: Math.round(amountOre) / 100,
      currency: "SEK",
      transaction_id: bookingId,
    });

    try {
      localStorage.setItem(key, String(Date.now()));
    } catch {
      // Ignore: see above.
    }
  }, [bookingId, amountOre, email, phone]);

  return null;
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}
