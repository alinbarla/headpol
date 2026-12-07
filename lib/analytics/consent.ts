export const CONSENT_KEY = "cookie-consent";
export const PREFS_KEY = "cookie-preferences";
export const CONSENT_UPDATED_EVENT = "cookie-consent-updated";

export type CookiePrefs = {
  necessary: boolean;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
};

export const DENIED_PREFS: CookiePrefs = {
  necessary: true,
  functional: false,
  analytics: false,
  marketing: false,
};

export const ALL_PREFS: CookiePrefs = {
  necessary: true,
  functional: true,
  analytics: true,
  marketing: true,
};

/**
 * Inline head stub: Consent Mode defaults before any tag can fire, then the
 * visitor's stored choice as an update. The update has to sit here, ahead of
 * the Google Ads config calls in the head (GoogleAdsCallTracking): config
 * commands run with the consent state they find in dataLayer, so a returning
 * visitor who accepted would otherwise get a denied (npa=1) call-tracking
 * request. Same mapping as pushConsentUpdate below.
 */
export const CONSENT_DEFAULT_STUB = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{'ad_storage':'denied','analytics_storage':'denied','ad_user_data':'denied','ad_personalization':'denied'});try{var p=JSON.parse(localStorage.getItem('${PREFS_KEY}')||'null');if(p){var m=p.marketing?'granted':'denied';gtag('consent','update',{'ad_storage':m,'analytics_storage':p.analytics?'granted':'denied','ad_user_data':m,'ad_personalization':m});}}catch(e){}`;

export function readStoredPrefs(): CookiePrefs | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(PREFS_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CookiePrefs;
    return { ...parsed, necessary: true };
  } catch {
    return null;
  }
}

export function pushConsentUpdate(prefs: CookiePrefs) {
  window.dataLayer = window.dataLayer || [];
  // Match Google's snippet: push the Arguments object, not a plain array.
  function gtag(command: string, action: string, params: Record<string, string>) {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments as unknown as Record<string, unknown>);
    void command;
    void action;
    void params;
  }
  gtag("consent", "update", {
    ad_storage: prefs.marketing ? "granted" : "denied",
    analytics_storage: prefs.analytics ? "granted" : "denied",
    ad_user_data: prefs.marketing ? "granted" : "denied",
    ad_personalization: prefs.marketing ? "granted" : "denied",
  });
  window.dispatchEvent(new Event(CONSENT_UPDATED_EVENT));
}

export function persistPrefs(prefs: CookiePrefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  localStorage.setItem(CONSENT_KEY, CONSENT_VERSION);
  pushConsentUpdate(prefs);
}

/**
 * Bumped when the banner's wording changes what a "yes" covers. Version 2
 * (2026-12-07): the Analys box now covers our own heatmap, typed form text and
 * the stored visitor id. Answers saved under the old text ("true") said those
 * ran regardless of the box, so those visitors are asked again.
 */
export const CONSENT_VERSION = "2";

/** Window event that reopens the cookie panel (footer "Cookieinställningar"). */
export const OPEN_COOKIE_SETTINGS_EVENT = "cookie-settings-open";

export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
}

/** True once the visitor has answered the current version of the banner. */
export function hasCurrentConsentAnswer(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(CONSENT_KEY) === CONSENT_VERSION;
  } catch {
    return false;
  }
}

/**
 * Our own heatmap (clicks, scroll, cursor), typed form text and the
 * persistent visitor id need the Analys box. No answer yet means no.
 */
export function allowsFirstPartyAnalytics(prefs: CookiePrefs | null): boolean {
  return prefs?.analytics === true;
}

/** Current first-party analytics consent, read from this browser. */
export function hasFirstPartyAnalyticsConsent(): boolean {
  if (!hasCurrentConsentAnswer()) return false;
  try {
    return allowsFirstPartyAnalytics(readStoredPrefs());
  } catch {
    return false;
  }
}
