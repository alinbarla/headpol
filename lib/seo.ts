import type { Metadata } from "next";
import { CONTACT_EMAIL, CONTACT_PHONE } from "@/lib/booking";
import {
  MUNICIPALITY_NAMES,
  MUNICIPALITY_PAGE_SLUGS,
} from "@/lib/content/municipalities";
import { type Locale } from "@/lib/i18n";

function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (explicit) return explicit;

  const vercelHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercelHost) {
    return `https://${vercelHost.replace(/^https?:\/\//, "")}`;
  }

  return "https://stralkastarpolering.se";
}

/** Canonical production origin (no trailing slash). */
export const SITE_URL = resolveSiteUrl();

export const BRAND = "Strålkastarpolering";
export const LEGAL_NAME = "Strålkastarpolering";

/** Stable first-publish date for the site (ISO 8601), used in WebPage schema. */
export const PUBLISHED_DATE =
  process.env.NEXT_PUBLIC_PUBLISHED_DATE ?? "2026-01-01";

/** Last meaningful public-content change. Do not use `new Date()` in schema. */
export const DATE_MODIFIED = "2026-12-01";

/** Optional Google Search Console verification token. */
export const GOOGLE_SITE_VERIFICATION =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ?? "";

/** Sole Google Tag Manager container. Ads tags live inside this container. */
export const GTM_ID = "GTM-5R4PWQ2N";

/** Default Open Graph / social share image (1200x630). */
export const OG_IMAGE = {
  url: `${SITE_URL}/opengraph-image`,
  width: 1200,
  height: 630,
};

/** Logo used for Organization / LocalBusiness structured data (PNG ≥112px). */
export const LOGO_URL = `${SITE_URL}/apple-icon`;
export const LOGO_WIDTH = 180;
export const LOGO_HEIGHT = 180;

/**
 * Service-area business: no public street address. We expose city-level
 * locality plus a geo circle describing the area we travel to.
 */
export const NAP = {
  name: BRAND,
  legalName: LEGAL_NAME,
  email: CONTACT_EMAIL,
  /** E.164, schema/tel friendly. */
  phone: `+${CONTACT_PHONE.replace(/[^\d]/g, "")}`,
  addressLocality: "Stockholm",
  addressRegion: "Stockholms län",
  postalRegion: "SE",
  addressCountry: "SE",
  /** Approx. Stockholm centre. */
  geo: { latitude: 59.3293, longitude: 18.0686 },
  /** Travel radius in metres (~40 km around Stockholm). */
  serviceRadius: 40000,
  priceRange: "899–2599 kr",
  currency: "SEK",
} as const;

/**
 * Schema.org opening hours, matching the booking rules in admin: Saturday is
 * switched off there, and the last weekday slot starts at 20:00. Update this
 * (and the hours copy in messages/*.json) when the rules change.
 */
export const OPENING_HOURS = {
  weekdays: {
    days: [
      "https://schema.org/Monday",
      "https://schema.org/Tuesday",
      "https://schema.org/Wednesday",
      "https://schema.org/Thursday",
      "https://schema.org/Friday",
    ],
    opens: "16:00",
    closes: "21:00",
  },
  sunday: {
    days: ["https://schema.org/Sunday"],
    opens: "08:00",
    closes: "20:00",
  },
} as const;

/**
 * Areas we serve (Stockholms län kommuner except Norrtälje, plus Tumba).
 * Surfaced in chips and AreaServed schema for local relevance.
 */
export const SERVICE_AREAS = MUNICIPALITY_NAMES;

/** Swedish cluster pages — every SERVICE_AREAS entry has a unique local page. */
export const AREA_PAGE_SLUGS: Record<string, string> = MUNICIPALITY_PAGE_SLUGS;

/**
 * Live Google Business Profile Place ID (public identifier from Places API).
 * Keep in sync with production `GOOGLE_PLACE_ID`.
 */
export const GOOGLE_BUSINESS_PLACE_ID = "ChIJE1kTClV5X0YRiZKF0JqvRYI";

/** Stable Maps URL for schema.org `sameAs` and profile links. */
export const GOOGLE_BUSINESS_PROFILE_URL = `https://www.google.com/maps/search/?api=1&query_place_id=${GOOGLE_BUSINESS_PLACE_ID}`;

/** Opens the "write a review" dialog for the profile (post-job email). */
export const GOOGLE_WRITE_REVIEW_URL = `https://search.google.com/local/writereview?placeid=${GOOGLE_BUSINESS_PLACE_ID}`;

/** External profiles for Organization / LocalBusiness `sameAs`. */
export const SOCIAL_PROFILES: string[] = [
  GOOGLE_BUSINESS_PROFILE_URL,
  "https://www.youtube.com/@Strålkastarpolering",
  // Add Facebook / Instagram when available.
];

/** Keywords used in <meta keywords> and content guidance. */
export const KEYWORDS: Record<Locale, string[]> = {
  sv: [
    "polera strålkastare",
    "strålkastarpolering",
    "strålkastarpolering Stockholm",
    "strålkastarpolering Stockholms län",
    "strålkastare restaurering",
    "strålkastarrenovering",
    "strålkastarrenovering Stockholm",
    "renovera strålkastare",
    "blanka strålkastare",
    "gulnade strålkastare",
    "matta strålkastare",
    "repiga strålkastare",
    "strålkastare besiktning",
    "rengöra strålkastare",
    "strålkastarpolering kit",
    "polera strålkastare kit",
    "bil strålkastare Stockholm",
    "strålkastarpolering Huddinge",
    "strålkastarpolering Solna",
    "strålkastarpolering Arenastaden",
    "strålkastarpolering Nacka",
    "strålkastarpolering Sickla",
    "strålkastarpolering Sollentuna",
    "strålkastarpolering Tureberg",
    "strålkastarpolering Södertälje",
    "strålkastarpolering Djursholm",
    "strålkastarpolering Åkersberga",
    "strålkastarpolering Handen",
    "strålkastarpolering Barkarby",
    "strålkastarpolering Gustavsberg",
    "strålkastarpolering Tullinge",
    "strålkastarpolering Flemingsberg",
    "strålkastarpolering Saltsjöbaden",
    "mobil strålkastarpolering",
    "ppf strålkastare",
    "strålkastarfolie",
    "ppf folie",
    "polering ppf",
  ],
};

export function localeUrl(_locale: string, path = ""): string {
  const clean = path.replace(/^\/+/, "");
  return clean ? `${SITE_URL}/${clean}` : SITE_URL;
}

/** BCP 47 language tags for <html lang> and hreflang. */
export function htmlLang(_locale?: string): string {
  return "sv-SE";
}

/** OG locale codes (underscore form). */
export function ogLocale(_locale?: string): string {
  return "sv_SE";
}

/** hreflang map. The site is Swedish-only; x-default points at the same URL. */
export function languageAlternates(path = ""): Record<string, string> {
  const url = localeUrl("sv", path);
  return {
    "sv-SE": url,
    "x-default": url,
  };
}

/**
 * Per-page title, description, canonical and hreflang. Layout metadata must
 * not set canonical/languages.
 */
export function buildPageMetadata({
  locale,
  path = "",
  title,
  description,
  absoluteTitle = false,
  video,
}: {
  locale: string;
  path?: string;
  title: string;
  description: string;
  absoluteTitle?: boolean;
  video?: {
    embedUrl: string;
    thumbnailUrl: string;
    width: number;
    height: number;
  };
}): Metadata {
  const canonical = localeUrl(locale, path);
  const images = video
    ? [
        {
          url: video.thumbnailUrl,
          width: video.width,
          height: video.height,
          alt: title,
        },
        {
          url: OG_IMAGE.url,
          width: OG_IMAGE.width,
          height: OG_IMAGE.height,
          alt: title,
        },
      ]
    : [
        {
          url: OG_IMAGE.url,
          width: OG_IMAGE.width,
          height: OG_IMAGE.height,
          alt: title,
        },
      ];

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: {
      canonical,
      languages: languageAlternates(path),
    },
    openGraph: {
      type: video ? ("video.other" as const) : ("website" as const),
      title,
      description,
      url: canonical,
      locale: ogLocale(locale),
      images,
      ...(video
        ? {
            videos: [
              {
                url: video.embedUrl,
                width: video.width,
                height: video.height,
                type: "text/html",
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [video ? video.thumbnailUrl : OG_IMAGE.url],
    },
  };
}
