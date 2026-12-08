import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { NextIntlClientProvider } from "next-intl";
import { GoogleTagManager } from "@/components/analytics/GoogleTagManager";
import {
  GOOGLE_ADS_ID,
  GoogleAdsCallTracking,
} from "@/components/analytics/GoogleAdsCallTracking";
import { DeferredGoogleTagManager } from "@/components/analytics/DeferredGoogleTagManager";
import { GTM_ID } from "@/lib/seo";
import { AttributionCapture } from "@/components/analytics/AttributionCapture";
import { MobileBookBar } from "@/components/booking/MobileBookBar";
import { LazyHeatmapTracker } from "@/components/analytics/LazyHeatmapTracker";
import { LazyReplayBridge } from "@/components/analytics/LazyReplayBridge";
import { getAdminOrigins } from "@/lib/analytics/origins";
import { JsonLd } from "@/components/seo/JsonLd";
import { CookiePanel } from "@/components/ui/cookie-banner-1";
import { GrainOverlay } from "@/components/layout/GrainOverlay";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, type Locale } from "@/lib/i18n";
import {
  BRAND,
  GOOGLE_SITE_VERIFICATION,
  KEYWORDS,
  OG_IMAGE,
  SITE_URL,
  htmlLang,
  ogLocale,
} from "@/lib/seo";
import { buildLocalBusinessJsonLd } from "@/lib/structuredData";
import { getPlaceReviews } from "@/lib/places/reviews";
import { LazyChatWidget } from "@/components/chat/LazyChatWidget";
import { getChatSettings, isAiConfigured } from "@/lib/chat/settings";
import "../globals.css";

// Both families are variable fonts: one preloaded file per family covers every
// weight, so no weight swaps in after first paint (which shifted the hero).
// Self-hosted (app/fonts, Latin subset from @fontsource-variable, OFL) since
// 2026-12-08: next/font/google downloads at build time and failed Vercel
// builds four times that day ("queries have exactly one entry").
const libreFranklin = localFont({
  src: "../fonts/libre-franklin-latin-wght-normal.woff2",
  variable: "--font-libre",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: true,
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});

const publicSans = localFont({
  src: "../fonts/public-sans-latin-wght-normal.woff2",
  variable: "--font-public",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: true,
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});

export const viewport: Viewport = {
  themeColor: "#111111",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

type LayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

// Public pages are prerendered and served from the CDN. The reviews cron
// revalidates them on demand after each snapshot refresh; this daily window
// is the fallback when Google's quota blocks a refresh.
export const revalidate = 86400;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });

  const title = t("title");
  const description = t("description");

  return {
    metadataBase: new URL(SITE_URL),
    applicationName: BRAND,
    title: {
      default: title,
      template: `%s | ${BRAND}`,
    },
    description,
    keywords: KEYWORDS[locale as Locale] ?? KEYWORDS.sv,
    authors: [{ name: BRAND }],
    creator: BRAND,
    publisher: BRAND,
    category: "Automotive",
    openGraph: {
      type: "website",
      siteName: BRAND,
      locale: ogLocale(locale),
      images: [
        {
          url: OG_IMAGE.url,
          width: OG_IMAGE.width,
          height: OG_IMAGE.height,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      images: [OG_IMAGE.url],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    ...(GOOGLE_SITE_VERIFICATION
      ? { verification: { google: GOOGLE_SITE_VERIFICATION } }
      : {}),
    formatDetection: { telephone: true, email: true, address: false },
    icons: {
      icon: [
        { url: "/icon", sizes: "96x96", type: "image/png" },
        { url: "/icon.svg", sizes: "96x96", type: "image/svg+xml" },
      ],
      apple: [{ url: "/apple-icon", sizes: "180x180", type: "image/png" }],
    },
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as Locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const allMessages = await getMessages();
  const messages = Object.fromEntries(
    (['nav', 'hero', 'process', 'booking', 'contact'] as const).map((namespace) => [
      namespace,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (allMessages as Record<string, unknown>)[namespace],
    ])
  );
  const tMeta = await getTranslations({ locale, namespace: "metadata" });
  const adminOrigins = getAdminOrigins();
  const [placeReviews, chatSettings] = await Promise.all([getPlaceReviews(), getChatSettings()]);

  return (
    <html lang={htmlLang(locale)} className={`${libreFranklin.variable} ${publicSans.variable} h-full`}>
      <head>
        <GoogleTagManager />
        <GoogleAdsCallTracking />
        <JsonLd
          id="local-business"
          data={buildLocalBusinessJsonLd(tMeta("description"), {
            rating: placeReviews.rating,
            userRatingCount: placeReviews.userRatingCount,
          })}
        />
      </head>
      <body className="min-h-full antialiased">
        {GTM_ID ? (
          <DeferredGoogleTagManager gtmId={GTM_ID} adsId={GOOGLE_ADS_ID} />
        ) : null}
        <AttributionCapture />
        <LazyHeatmapTracker />
        <LazyReplayBridge adminOrigins={adminOrigins} />
        <GrainOverlay />
        <NextIntlClientProvider messages={messages}>
          {children}
          <MobileBookBar />
        </NextIntlClientProvider>
        <CookiePanel
          privacyHref="/integritetspolicy"
          termsHref="/villkor"
        />
        {chatSettings.enabled ? (
          <LazyChatWidget aiOn={chatSettings.aiEnabled && isAiConfigured()} />
        ) : null}
      </body>
    </html>
  );
}
