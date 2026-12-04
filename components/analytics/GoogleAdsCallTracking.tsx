import { CONTACT_PHONE_DISPLAY } from "@/lib/booking";

/** Google Ads account Stralkastarpolering.se (186-123-3590). */
export const GOOGLE_ADS_ID = "AW-18407352152";

/**
 * GA4 property "Stralkastarpolering" (551725693), web stream measurement ID.
 * Until 2026-11-20 it only came through GTM-5R4PWQ2N, which now 404s, so it
 * is configured here on the same gtag.js as the Ads tag. Consent Mode applies.
 */
export const GA4_MEASUREMENT_ID = "G-5FC03QW2M4";

/**
 * Conversion labels in that account (Goals → Conversions):
 * - booking: "Bokning (webb)", primary, value from the booking.
 * - websiteCall: "Samtal från webbplats", Google forwarding number swap.
 * - clickToCall: "Klick på telefonnummer", secondary (observation only).
 */
export const GOOGLE_ADS_LABELS = {
  booking: "nfWqCO7v0eccENjOp8lE",
  websiteCall: "bXv8CLOKgcUdENjOp8lE",
  clickToCall: "2ETWCLaKgcUdENjOp8lE",
} as const;

export function googleAdsSendTo(label: keyof typeof GOOGLE_ADS_LABELS) {
  return `${GOOGLE_ADS_ID}/${GOOGLE_ADS_LABELS[label]}`;
}

/**
 * Google Ads tag config, placed right after the head stub that defines `gtag`
 * and the Consent Mode defaults. gtag.js itself (~165 KB) is loaded by
 * DeferredGoogleTagManager after window `load`, so it stays off the LCP path
 * on mobile. Config and conversion calls made before it arrives wait in
 * dataLayer.
 */
export function GoogleAdsCallTracking() {
  return (
    <>
      <script
        id="google-ads-phone-conversion"
        dangerouslySetInnerHTML={{
          __html: `gtag('js', new Date());
gtag('config', '${GOOGLE_ADS_ID}', { 'allow_enhanced_conversions': true });
gtag('config', '${GA4_MEASUREMENT_ID}');
gtag('config', '${googleAdsSendTo("websiteCall")}', {
  'phone_conversion_number': '${CONTACT_PHONE_DISPLAY}'
});`,
        }}
      />
      <script
        id="google-ads-click-to-call"
        dangerouslySetInnerHTML={{
          __html: `function gtag_report_conversion(url) {
  var called = false;
  var callback = function () {
    if (called) return;
    called = true;
    if (typeof(url) != 'undefined') {
      window.location = url;
    }
  };
  gtag('event', 'conversion', {
      'send_to': '${googleAdsSendTo("clickToCall")}',
      'value': 1.0,
      'currency': 'SEK',
      'event_callback': callback
  });
  setTimeout(callback, 800);
  return false;
}`,
        }}
      />
    </>
  );
}
