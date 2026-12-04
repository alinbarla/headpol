"use client";

import type { MouseEvent, ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { selectBookingService } from "@/lib/bookingNav";
import type { ProductId } from "@/lib/products";

/**
 * A booking link on a page that has the booking form. It jumps to "#booking"
 * on the same page, so the visitor stays and the query string (with any ad
 * click ID) is kept. With a service, a click also selects it in the form.
 * Before hydration it is a plain "#booking" jump.
 */
export function OnPageBookingLink({
  productId,
  variant,
  className,
  children,
}: {
  /** Service to select in the form; null keeps the visitor's current choice. */
  productId: ProductId | null;
  /** Pill button style. Leave it out for a text link. */
  variant?: "primary" | "ghost" | "outline" | "dark";
  className?: string;
  children: ReactNode;
}) {
  const onClick = productId
    ? (event: MouseEvent<HTMLAnchorElement>) => {
        if (selectBookingService(productId)) event.preventDefault();
      }
    : undefined;

  if (variant) {
    return (
      <Button
        href="#booking"
        variant={variant}
        className={className}
        onClick={onClick}
      >
        {children}
      </Button>
    );
  }

  return (
    <a href="#booking" className={className} onClick={onClick}>
      {children}
    </a>
  );
}
