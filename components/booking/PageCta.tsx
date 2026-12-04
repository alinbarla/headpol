import Link from "next/link";
import type { ReactNode } from "react";
import { OnPageBookingLink } from "@/components/booking/OnPageBookingLink";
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
 */
export function PageCtaButton({
  href,
  bookingOnPage,
  variant = "primary",
  className,
  children,
}: CtaProps & { variant?: "primary" | "ghost" | "outline" | "dark" }) {
  const service = bookingOnPage ? bookingHrefService(href) : undefined;

  if (service !== undefined) {
    return (
      <OnPageBookingLink
        productId={service}
        variant={variant}
        className={className}
      >
        {children}
      </OnPageBookingLink>
    );
  }

  return (
    <Button href={href} variant={variant} className={className}>
      {children}
    </Button>
  );
}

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
