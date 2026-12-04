import { LOCATION_SLUGS } from "@/lib/content/municipalities";

export const CLUSTER_SLUGS = [
  "stralkastarpolering",
  "stralkastarrenovering",
  "ppf",
  "polering-ppf",
  "gula-stralkastare",
  "stralkastare-besiktning",
  "byta-stralkastare-pris",
  "polera-stralkastare-kit",
  ...LOCATION_SLUGS,
  "priser",
  "fore-bilder",
  "faq",
  "om-oss",
] as const;

export type ClusterSlug = (typeof CLUSTER_SLUGS)[number];

export function isClusterSlug(value: string): value is ClusterSlug {
  return (CLUSTER_SLUGS as readonly string[]).includes(value);
}

/**
 * The pages Google Ads sends clicks to (docs/google-ads-search-build.json):
 * ad final URLs, keyword final URLs, and the service pages behind the
 * sitelinks and price assets. These pages carry the booking form, so ad
 * visitors book without leaving the page they landed on. The FAQ and
 * before/after sitelinks are left out: a form there would push their content
 * down. Add a slug here when an ad, keyword or asset gets a new URL.
 */
export const AD_LANDING_SLUGS = [
  // Ad final URLs
  "stralkastarpolering",
  "stralkastarpolering-stockholm",
  "gula-stralkastare",
  "stralkastare-besiktning",
  "byta-stralkastare-pris",
  "priser",
  // Keyword final URLs (ad group Område)
  "stralkastarpolering-solna",
  "stralkastarpolering-nacka",
  "stralkastarpolering-taby",
  "stralkastarpolering-huddinge",
  "stralkastarpolering-sodertalje",
  "stralkastarpolering-sollentuna",
  "stralkastarpolering-jarfalla",
  "stralkastarpolering-lidingo",
  "stralkastarpolering-haninge",
  "stralkastarpolering-tyreso",
  // Sitelinks and price assets
  "ppf",
  "polering-ppf",
] as const;

export function isAdLandingSlug(value: string): boolean {
  return (AD_LANDING_SLUGS as readonly string[]).includes(value);
}
