"use client";

import { openCookieSettings } from "@/lib/analytics/consent";
import { cn } from "@/lib/utils";

/** Reopens the cookie panel so a choice can be changed or withdrawn. */
export function CookieSettingsButton({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={openCookieSettings}
      className={cn("cursor-pointer text-left", className)}
    >
      {label}
    </button>
  );
}
