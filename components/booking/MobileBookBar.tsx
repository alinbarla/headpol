"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { PhoneCallLink } from "@/components/analytics/PhoneCallLink";
import { visiblePath } from "@/components/layout/SiteHeader";
import { countFunnelStep } from "@/lib/analytics/funnelClient";
import { trackSiteEvent } from "@/lib/analytics/siteEvent";
import { CONTACT_PHONE_DISPLAY } from "@/lib/booking";
import { selectBookingService } from "@/lib/bookingNav";
import { isAdLandingSlug } from "@/lib/content/slugs";
import { PRODUCTS, type ProductId } from "@/lib/products";

/** Pages where a booking button would be out of place. */
const HIDDEN_ON = new Set(["/bokningsbekraftelse", "/integritetspolicy", "/villkor", "/smootherly"]);

/** Show the bar once the visitor has scrolled this far past the top. */
const SHOW_AFTER_PX = 480;

function serviceForPath(path: string): ProductId {
  if (path === "/ppf") return "ppf";
  if (path === "/polering-ppf") return "polering-ppf";
  return "polering";
}

/** True while any part of the element is inside the viewport. */
function onScreen(id: string): boolean {
  const el = document.getElementById(id);
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.top < window.innerHeight && r.bottom > 0;
}

/**
 * Phones only: a booking pill (and a call button) pinned to the bottom left,
 * beside the chat launcher. On phones the header has no "Boka" link and the
 * booking form sits ~9 000 px down the home page, so without this a visitor
 * who scrolls past the hero has no visible way to book. Hidden at the top of
 * the page and while the booking section or the footer is on screen.
 */
export function MobileBookBar() {
  const t = useTranslations("nav");
  const path = visiblePath(usePathname());
  const [visible, setVisible] = useState(false);

  const hidden = HIDDEN_ON.has(path);
  const bookingOnPage = path === "/" || isAdLandingSlug(path.slice(1));
  const service = serviceForPath(path);
  const href = bookingOnPage ? "#booking" : `/?service=${service}#booking`;
  const price = PRODUCTS[service].priceLabel.replace(/kr$/, " kr");

  useEffect(() => {
    if (hidden) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      setVisible(
        window.scrollY > SHOW_AFTER_PX && !onScreen("booking") && !onScreen("contact")
      );
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // The booking form loads lazily and FAQ items open: page height changes
    // without a scroll event, which would leave the bar in a stale state.
    const resized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    resized?.observe(document.body);
    return () => {
      resized?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [hidden, path]);

  if (hidden) return null;

  return (
    <div
      className={`fixed bottom-4 left-4 right-[92px] z-40 flex items-center gap-2 transition-[opacity,transform] duration-300 motion-reduce:transition-none md:hidden ${
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
      }`}
      inert={!visible}
    >
      <a
        href={href}
        onClick={(event) => {
          countFunnelStep("sticky_book_clicked");
          trackSiteEvent("sticky_book_click", { service });
          // The price shown is this page's service: open the form on it too.
          if (bookingOnPage && service !== "polering" && selectBookingService(service)) {
            event.preventDefault();
          }
        }}
        className="flex h-[54px] min-w-0 flex-1 items-center justify-center gap-2 rounded-full border border-beam bg-beam px-5 font-display text-base font-semibold text-void shadow-[0_12px_28px_-12px_rgba(0,0,0,0.6),0_0_30px_rgba(255,243,38,0.18)] active:scale-[0.98] motion-reduce:transform-none"
      >
        <span>{t("bookTime")}</span>
        <span className="truncate text-sm font-medium opacity-80">· {price}</span>
      </a>
      <PhoneCallLink className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full border border-white/20 bg-black/80 text-white backdrop-blur active:scale-[0.98] motion-reduce:transform-none">
        <span className="sr-only">{t("callUs", { phone: CONTACT_PHONE_DISPLAY })}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
      </PhoneCallLink>
    </div>
  );
}
