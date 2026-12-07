import Link from "next/link";
import type { ReactNode } from "react";
import { OnPageBookingLink } from "@/components/booking/OnPageBookingLink";
import { CallbackButton } from "@/components/chat/CallbackButton";
import { Button } from "@/components/ui/Button";
import { bookingHrefService } from "@/lib/bookingNav";

type CtaProps = {
  href: string;
  /** The page renders the booking form itself (see AD_LANDING_SLUGS). */
  bookingOnPage: boolean;
  className?: string;
  children: ReactNode;
};

/**
 * Button for content pages. When the page has the booking form, a link to the
 * home page's form ("/#booking", "/?service=…#booking") stays on this page.
 *
 * A main booking button (primary, no custom width) gets a secondary
 * "Ring mig upp" button right after it, which opens a small callback form.
 * Pass `callback={false}` to leave it out, or `callback` to force it.
 */
export function PageCtaButton({
  href,
  bookingOnPage,
  variant = "primary",
  className,
  callback,
  children,
}: CtaProps & {
  variant?: "primary" | "ghost" | "outline" | "dark";
  callback?: boolean;
}) {
  const service = bookingOnPage ? bookingHrefService(href) : undefined;
  const withCallback = callback ?? (variant === "primary" && !className);

  const cta =
    service !== undefined ? (
      <OnPageBookingLink
        productId={service}
        variant={variant}
        className={className}
      >
        {children}
      </OnPageBookingLink>
    ) : (
      <Button href={href} variant={variant} className={className}>
        {children}
      </Button>
    );

  if (!withCallback) return cta;
  return (
    <>
      {cta}
      <CallbackButton />
    </>
  );
}

/** "Ring mig upp" on its own, for pages that place it themselves. */
export { CallbackButton as PageCallbackButton };

/** Text link version of PageCtaButton. */
export function PageCtaLink({
  href,
  bookingOnPage,
  className,
  children,
}: CtaProps) {
  const service = bookingOnPage ? bookingHrefService(href) : undefined;

  if (service !== undefined) {
    return (
      <OnPageBookingLink productId={service} className={className}>
        {children}
      </OnPageBookingLink>
    );
  }

  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
