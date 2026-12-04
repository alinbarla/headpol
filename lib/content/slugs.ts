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
 * The Google Ads final URLs (docs/google-ads-search-build.json). These pages
 * carry the booking form, so ad visitors book without leaving the page they
 * landed on. Add a slug here when an ad gets a new final URL.
 */
export const AD_LANDING_SLUGS = [
  "stralkastarpolering",
  "stralkastarpolering-stockholm",
  "gula-stralkastare",
  "stralkastare-besiktning",
  "byta-stralkastare-pris",
  "priser",
] as const;

export function isAdLandingSlug(value: string): boolean {
  return (AD_LANDING_SLUGS as readonly string[]).includes(value);
}
