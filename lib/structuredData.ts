import { getTranslations } from "next-intl/server";
import type { Locale } from "@/lib/i18n";
import type { ClusterDoc } from "@/lib/content/types";
import { PRODUCT_LIST, PRODUCTS, type CatalogProduct } from "@/lib/products";
import {
  BRAND,
  DATE_MODIFIED,
  LEGAL_NAME,
  LOGO_HEIGHT,
  LOGO_URL,
  LOGO_WIDTH,
  NAP,
  OG_IMAGE,
  OPENING_HOURS,
  PUBLISHED_DATE,
  SERVICE_AREAS,
  SITE_URL,
  SOCIAL_PROFILES,
  localeUrl,
} from "@/lib/seo";
import { PPF_YOUTUBE } from "@/lib/youtube";

/**
 * Whether Google Places rating may be emitted as AggregateRating on
 * LocalBusiness. Only set true when the same rating is visible on-page
 * (GoogleReviews / LiveReviewRating) so rich-result rules are met.
 */
export const REVIEWS_ARE_REAL = true;

export type LocalBusinessReviewsInput = {
  rating?: number | null;
  userRatingCount?: number | null;
};

const ORG_ID = `${SITE_URL}/#organization`;
const BUSINESS_ID = `${SITE_URL}/#localbusiness`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const POLERING_ID = `${SITE_URL}/#service-polering`;
const RENOVERING_ID = `${SITE_URL}/#service-renovering`;
const PPF_ID = `${SITE_URL}/#service-ppf`;
const COMBO_ID = `${SITE_URL}/#service-combo`;

const SERVICE_KNOWLEDGE = [
  "Polera strålkastare",
  "Strålkastarpolering",
  "Strålkastarrenovering",
  "PPF-folie strålkastare",
  "Polering + PPF",
];

function logoImage() {
  return {
    "@type": "ImageObject",
    url: LOGO_URL,
    width: LOGO_WIDTH,
    height: LOGO_HEIGHT,
  };
}

function shareImage() {
  return {
    "@type": "ImageObject",
    url: OG_IMAGE.url,
    width: OG_IMAGE.width,
    height: OG_IMAGE.height,
  };
}

function areaServed() {
  return [
    {
      "@type": "AdministrativeArea",
      name: NAP.addressRegion,
    },
    ...SERVICE_AREAS.map((name) => ({
      "@type": "City",
      name,
    })),
  ];
}

function organizationNode() {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: BRAND,
    legalName: LEGAL_NAME,
    alternateName: "Strålkastarpolering Stockholm",
    url: SITE_URL,
    email: NAP.email,
    telephone: NAP.phone,
    logo: logoImage(),
    image: shareImage(),
    contactPoint: {
      "@type": "ContactPoint",
      telephone: NAP.phone,
      email: NAP.email,
      contactType: "customer service",
      areaServed: "SE",
      availableLanguage: ["sv-SE"],
    },
    knowsAbout: SERVICE_KNOWLEDGE,
    ...(SOCIAL_PROFILES.length ? { sameAs: SOCIAL_PROFILES } : {}),
  };
}

function localBusinessNode(
  description?: string,
  reviews?: LocalBusinessReviewsInput
) {
  const rating = reviews?.rating;
  const userRatingCount = reviews?.userRatingCount;

  return {
    // String type (not an array): audit tools often only read the first @type
    // and miss LocalBusiness when it is listed after AutoRepair.
    "@type": "LocalBusiness",
    additionalType: "https://schema.org/AutoRepair",
    "@id": BUSINESS_ID,
    name: BRAND,
    legalName: LEGAL_NAME,
    alternateName: "Strålkastarpolering Stockholm",
    url: SITE_URL,
    email: NAP.email,
    telephone: NAP.phone,
    ...(description ? { description } : {}),
    image: OG_IMAGE.url,
    logo: logoImage(),
    priceRange: NAP.priceRange,
    currenciesAccepted: NAP.currency,
    paymentAccepted: "Credit Card, Swish",
    parentOrganization: { "@id": ORG_ID },
    address: {
      "@type": "PostalAddress",
      addressLocality: NAP.addressLocality,
      addressRegion: NAP.addressRegion,
      addressCountry: NAP.addressCountry,
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: NAP.geo.latitude,
      longitude: NAP.geo.longitude,
    },
    areaServed: areaServed(),
    serviceArea: {
      "@type": "GeoCircle",
      geoMidpoint: {
        "@type": "GeoCoordinates",
        latitude: NAP.geo.latitude,
        longitude: NAP.geo.longitude,
      },
      geoRadius: NAP.serviceRadius,
    },
    openingHours: [
      `Sa ${OPENING_HOURS.saturday.opens}-${OPENING_HOURS.saturday.closes}`,
      `Su ${OPENING_HOURS.sunday.opens}-${OPENING_HOURS.sunday.closes}`,
      `Mo-Fr ${OPENING_HOURS.weekdays.opens}-${OPENING_HOURS.weekdays.closes}`,
    ],
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: OPENING_HOURS.saturday.days,
        opens: OPENING_HOURS.saturday.opens,
        closes: OPENING_HOURS.saturday.closes,
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: OPENING_HOURS.sunday.days,
        opens: OPENING_HOURS.sunday.opens,
        closes: OPENING_HOURS.sunday.closes,
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: OPENING_HOURS.weekdays.days,
        opens: OPENING_HOURS.weekdays.opens,
        closes: OPENING_HOURS.weekdays.closes,
      },
    ],
    makesOffer: [
      { "@id": POLERING_ID },
      { "@id": PPF_ID },
      { "@id": COMBO_ID },
    ],
    knowsAbout: SERVICE_KNOWLEDGE,
    ...(SOCIAL_PROFILES.length ? { sameAs: SOCIAL_PROFILES } : {}),
    ...(REVIEWS_ARE_REAL && rating != null && userRatingCount != null
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: rating,
            // userRatingCount = all star ratings (text or not). Use ratingCount —
            // reviewCount would claim written reviews. Do not also emit
            // reviewCount from the reviews array (Places returns ≤5).
            ratingCount: userRatingCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  };
}

/**
 * Standalone LocalBusiness JSON-LD (not nested in @graph). Naive SEO crawlers
 * look for a top-level `"@type": "LocalBusiness"` and skip @graph arrays.
 * Emitted from the locale layout so every public page carries the same entity
 * (including AggregateRating when Places data is available).
 */
export function buildLocalBusinessJsonLd(
  description?: string,
  reviews?: LocalBusinessReviewsInput
) {
  return {
    "@context": "https://schema.org",
    ...localBusinessNode(description, reviews),
  };
}

function websiteNode(locale: Locale) {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: SITE_URL,
    name: BRAND,
    inLanguage: locale === "sv" ? "sv-SE" : "en-SE",
    publisher: { "@id": ORG_ID },
  };
}

function saleOffer(product: CatalogProduct): Record<string, unknown> {
  const url = localeUrl("sv", product.slug);
  const sale = String(Math.round(product.priceOre / 100));
  const list = String(Math.round(product.listPriceOre / 100));

  return {
    "@type": "Offer",
    "@id": `${url}#offer`,
    name: product.nameSv,
    description: product.shortSv,
    url,
    price: sale,
    priceCurrency: NAP.currency,
    availability: "https://schema.org/InStock",
    itemOffered: { "@id": `${SITE_URL}/#${product.schemaFragment}` },
    priceSpecification: [
      {
        "@type": "UnitPriceSpecification",
        priceType: "https://schema.org/ListPrice",
        price: list,
        priceCurrency: NAP.currency,
        valueAddedTaxIncluded: true,
        unitText: "par",
      },
      {
        "@type": "UnitPriceSpecification",
        priceType: "https://schema.org/SalePrice",
        price: sale,
        priceCurrency: NAP.currency,
        valueAddedTaxIncluded: true,
        unitText: "par",
      },
    ],
  };
}

function catalogService(product: CatalogProduct): Record<string, unknown> {
  return {
    "@type": "Service",
    "@id": `${SITE_URL}/#${product.schemaFragment}`,
    serviceType: product.nameSv,
    name: product.nameSv,
    description: product.shortSv,
    provider: { "@id": BUSINESS_ID },
    areaServed: areaServed(),
    url: localeUrl("sv", product.slug),
    offers: saleOffer(product),
  };
}

function breadcrumbList(
  url: string,
  items: Array<{ name: string; item: string }>
) {
  return {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.item,
    })),
  };
}

function faqPageNode(
  url: string,
  locale: Locale,
  items: Array<{ question: string; answer: string }>
) {
  return {
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    inLanguage: locale === "sv" ? "sv-SE" : "en-SE",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

const PPF_VIDEO_ID = `${SITE_URL}/ppf#video`;

export function ppfVideoObject(): Record<string, unknown> {
  const poster = `${SITE_URL}${PPF_YOUTUBE.posterSrc}`;
  return {
    "@type": "VideoObject",
    "@id": PPF_VIDEO_ID,
    name: PPF_YOUTUBE.title,
    description: PPF_YOUTUBE.description,
    thumbnailUrl: [
      poster,
      PPF_YOUTUBE.thumbnailUrl,
      PPF_YOUTUBE.hqThumbnailUrl,
    ],
    uploadDate: PPF_YOUTUBE.uploadDate,
    duration: PPF_YOUTUBE.duration,
    embedUrl: PPF_YOUTUBE.embedUrl,
    contentUrl: PPF_YOUTUBE.watchUrl,
    url: PPF_VIDEO_ID,
    width: PPF_YOUTUBE.width,
    height: PPF_YOUTUBE.height,
    inLanguage: "sv-SE",
    isFamilyFriendly: true,
    publisher: { "@id": ORG_ID },
    author: { "@id": ORG_ID },
    potentialAction: {
      "@type": "WatchAction",
      target: PPF_YOUTUBE.watchUrl,
    },
  };
}

function webPageNode({
  url,
  name,
  description,
  locale,
  mainEntity,
  video,
  datePublished = PUBLISHED_DATE,
  dateModified = DATE_MODIFIED,
}: {
  url: string;
  name: string;
  description: string;
  locale: Locale;
  mainEntity?: { "@id": string };
  video?: { "@id": string };
  datePublished?: string;
  dateModified?: string;
}) {
  return {
    "@type": "WebPage",
    "@id": `${url}#webpage`,
    url,
    name,
    description,
    inLanguage: locale === "sv" ? "sv-SE" : "en-SE",
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": BUSINESS_ID },
    primaryImageOfPage: shareImage(),
    datePublished,
    dateModified,
    ...(mainEntity ? { mainEntity } : {}),
    ...(video ? { video, hasPart: video } : {}),
  };
}

export async function buildHomeStructuredData(
  locale: Locale
): Promise<Record<string, unknown>> {
  const tMeta = await getTranslations({ locale, namespace: "metadata" });
  const tFaq = await getTranslations({ locale, namespace: "faq" });

  const url = localeUrl(locale);
  const faqItems = tFaq.raw("items") as Array<{
    question: string;
    answer: string;
  }>;

  const renoveringName =
    locale === "sv" ? "Strålkastarrenovering" : "Headlight restoration";

  const renovering = {
    "@type": "Service",
    "@id": RENOVERING_ID,
    serviceType: renoveringName,
    name: renoveringName,
    description:
      locale === "sv"
        ? "Slipning, polering och UV-keramiskt skydd när du vill polera strålkastare."
        : "Sanding, polishing and UV ceramic protection for oxidized headlights.",
    provider: { "@id": BUSINESS_ID },
    areaServed: areaServed(),
    url: localeUrl("sv", "stralkastarrenovering"),
  };

  // LocalBusiness is emitted once in the locale layout (standalone, for naive
  // crawlers). Keep @id references here so the graph still ties together.
  return {
    "@context": "https://schema.org",
    "@graph": [
      organizationNode(),
      websiteNode(locale),
      catalogService(PRODUCTS.polering),
      catalogService(PRODUCTS.ppf),
      catalogService(PRODUCTS["polering-ppf"]),
      renovering,
      webPageNode({
        url,
        name: tMeta("title"),
        description: tMeta("description"),
        locale,
        video: { "@id": PPF_VIDEO_ID },
      }),
      breadcrumbList(url, [{ name: BRAND, item: url }]),
      faqPageNode(url, locale, faqItems),
      ppfVideoObject(),
    ],
  };
}

const KIND_SERVICE_ID: Partial<Record<ClusterDoc["kind"], string>> = {
  "service-polering": POLERING_ID,
  "service-renovering": RENOVERING_ID,
  "service-ppf": PPF_ID,
  "service-combo": COMBO_ID,
};

export function buildClusterStructuredData(
  page: ClusterDoc
): Record<string, unknown> {
  const url = localeUrl("sv", page.slug);
  const catalogByKind: Partial<Record<ClusterDoc["kind"], CatalogProduct>> = {
    "service-polering": PRODUCTS.polering,
    "service-ppf": PRODUCTS.ppf,
    "service-combo": PRODUCTS["polering-ppf"],
  };
  const catalog = catalogByKind[page.kind];
  const mainEntityId =
    KIND_SERVICE_ID[page.kind] ??
    (page.kind === "location" ? `${url}#service` : undefined);

  const crumbs: Array<{ name: string; item: string }> = [
    { name: BRAND, item: localeUrl("sv") },
  ];
  if (page.kind === "location" && page.locationName !== "Stockholm") {
    crumbs.push({
      name: "Stockholm",
      item: localeUrl("sv", "stralkastarpolering-stockholm"),
    });
  }
  crumbs.push({
    name: page.locationName ?? page.h1,
    item: url,
  });

  // LocalBusiness lives in the locale layout only — avoid duplicate entities.
  const graph: Record<string, unknown>[] = [
    organizationNode(),
    websiteNode("sv"),
    webPageNode({
      url,
      name: page.title,
      description: page.description,
      locale: "sv",
      mainEntity: mainEntityId ? { "@id": mainEntityId } : undefined,
      video: page.kind === "service-ppf" ? { "@id": PPF_VIDEO_ID } : undefined,
      datePublished: page.publishedAt,
      dateModified: page.updatedAt,
    }),
    breadcrumbList(url, crumbs),
  ];

  if (catalog) {
    graph.push({
      ...catalogService(catalog),
      name: page.h1,
      description: page.description,
      url,
    });
  } else if (page.kind === "service-renovering") {
    graph.push({
      "@type": "Service",
      "@id": RENOVERING_ID,
      serviceType: "Strålkastarrenovering",
      name: page.h1,
      description: page.description,
      provider: { "@id": BUSINESS_ID },
      areaServed: areaServed(),
      url,
    });
  }

  if (page.slug === "priser") {
    graph.push({
      "@type": "ItemList",
      "@id": `${url}#offers`,
      name: page.h1,
      numberOfItems: PRODUCT_LIST.length,
      itemListElement: PRODUCT_LIST.map((product, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: localeUrl("sv", product.slug),
        item: saleOffer(product),
      })),
    });
  }

  if (page.kind === "location" && page.locationName) {
    graph.push({
      "@type": "Service",
      "@id": `${url}#service`,
      serviceType: "Strålkastarpolering",
      name: page.h1,
      description: page.description,
      provider: { "@id": BUSINESS_ID },
      areaServed: {
        "@type": "City",
        name: page.locationName,
      },
      url,
    });
  }

  // FAQ rich results no longer show in Google Search (May 2026), but FAQPage
  // still describes visible Q&A for crawlers and other engines.
  if (page.faqs?.length) {
    graph.push(faqPageNode(url, "sv", page.faqs));
  }

  if (page.kind === "service-ppf") {
    graph.push(ppfVideoObject());
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}
