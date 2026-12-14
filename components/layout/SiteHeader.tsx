"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { isAdLandingSlug, isClusterSlug } from "@/lib/content/slugs";
import { routing } from "@/lib/i18n";

/**
 * The path the visitor sees. Pages are prerendered under the hidden locale
 * segment ("/sv/…", localePrefix "never"), so the server render reads that
 * form while the browser shows "/…". Comparing without it keeps both renders
 * the same.
 */
export function visiblePath(pathname: string): string {
  for (const locale of routing.locales) {
    if (pathname === `/${locale}`) return "/";
    if (pathname.startsWith(`/${locale}/`)) {
      return pathname.slice(locale.length + 1);
    }
  }
  return pathname;
}

type NavItem = {
  href: string;
  label: string;
  /** Longer label for the phone menu, where there is room for it. */
  longLabel?: string;
};

function NavLinks({
  items,
  pathname,
  className,
  long = false,
}: {
  items: NavItem[];
  pathname: string;
  className?: string;
  long?: boolean;
}) {
  return (
    <ul className={className}>
      {items.map((item) => {
        const slug = item.href.startsWith("/")
          ? item.href.slice(1).split("#")[0]
          : "";
        const active =
          Boolean(slug) &&
          pathname === `/${slug}` &&
          (isClusterSlug(slug) || slug === "presentkort");
        const itemClass = `cursor-pointer font-display text-sm font-semibold transition-colors ${
          active ? "text-beam" : "text-text-secondary hover:text-beam"
        }`;

        return (
          <li key={item.href}>
            {item.href.includes("#") ? (
              <a href={item.href} className={itemClass}>
                {long ? (item.longLabel ?? item.label) : item.label}
              </a>
            ) : (
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={itemClass}
              >
                {long ? (item.longLabel ?? item.label) : item.label}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function SiteHeader() {
  const t = useTranslations("nav");
  const pathname = visiblePath(usePathname());
  const isHome = pathname === "/";
  // The home page and the ad landing pages have the booking form on the page.
  const bookingOnPage = isHome || isAdLandingSlug(pathname.slice(1));

  const bookingHref = bookingOnPage ? "#booking" : "/#booking";

  const items: NavItem[] = [
    {
      href: "/stralkastarpolering",
      label: t("polishing"),
      longLabel: t("polishingLong"),
    },
    { href: "/ppf", label: t("ppf") },
    { href: "/polering-ppf", label: t("combo") },
    { href: "/priser", label: t("services") },
    { href: "/presentkort", label: t("giftCards") },
    { href: bookingHref, label: t("booking") },
  ];

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-void/70 backdrop-blur-xl">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-beam focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-void"
      >
        {t("skipToContent")}
      </a>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
        <Link
          href="/"
          className="headline-display cursor-pointer text-xl font-bold tracking-tight text-beam"
        >
          {t("brand")}
        </Link>

        <nav className="hidden md:block" aria-label="Primary">
          <NavLinks
            items={items}
            pathname={pathname}
            className="flex items-center gap-3 lg:gap-5"
          />
        </nav>

        <div className="flex items-center gap-2">
          <details className="relative md:hidden">
            <summary className="cursor-pointer list-none rounded-full border border-white/15 px-3 py-1.5 font-display text-sm font-semibold text-text-secondary hover:text-beam [&::-webkit-details-marker]:hidden">
              {t("menu")}
            </summary>
            <nav
              aria-label="Primary"
              className="absolute right-0 mt-2 min-w-48 rounded-xl border border-white/10 bg-void-elevated p-3 shadow-lg"
            >
              <NavLinks
                items={items}
                pathname={pathname}
                className="flex flex-col gap-3"
                long
              />
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
