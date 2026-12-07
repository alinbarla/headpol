import type { MetadataRoute } from "next";
import { BUSINESS_PATH, BUSINESS_PUBLISHED } from "@/lib/content/business";
import { CLUSTER_SLUGS, getClusterPage } from "@/lib/content/pages";
import { DATE_MODIFIED, localeUrl } from "@/lib/seo";

export const dynamic = "force-static";

const LEGAL_PATHS = ["villkor", "integritetspolicy"];

/** Hreflang lives in page <head>, not here — xhtml:link in a sitemap makes
 *  Chrome parse it as HTML (tags disappear). */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = DATE_MODIFIED;

  const home: MetadataRoute.Sitemap = [
    {
      url: localeUrl("sv"),
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
  ];

  const legal: MetadataRoute.Sitemap = LEGAL_PATHS.map((path) => ({
    url: localeUrl("sv", path),
    lastModified,
    changeFrequency: "yearly" as const,
    priority: 0.2,
  }));

  const cluster: MetadataRoute.Sitemap = CLUSTER_SLUGS.map((slug) => ({
    url: localeUrl("sv", slug),
    lastModified: getClusterPage(slug)?.updatedAt ?? lastModified,
    changeFrequency: "monthly" as const,
    priority:
      slug.startsWith("stralkastarpolering") ||
      slug === "ppf" ||
      slug === "polering-ppf"
        ? 0.8
        : 0.7,
  }));

  // Gift cards (2026-12-07): a static page outside the cluster content.
  const giftCards: MetadataRoute.Sitemap = [
    {
      url: localeUrl("sv", "presentkort"),
      lastModified: "2026-12-07",
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];

  // Business customers (2026-12-07): its own route with the quote form.
  const business: MetadataRoute.Sitemap = [
    {
      url: localeUrl("sv", BUSINESS_PATH),
      lastModified: BUSINESS_PUBLISHED,
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];

  return [...home, ...cluster, ...giftCards, ...business, ...legal];
}
