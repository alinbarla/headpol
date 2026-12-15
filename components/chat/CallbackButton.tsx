"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { trackSiteEvent } from "@/lib/analytics/siteEvent";

/** The dialog (and chat.css) load on the first click, not with the page. */
const CallbackDialog = dynamic(
  () => import("@/components/chat/CallbackDialog").then((m) => ({ default: m.CallbackDialog })),
  { ssr: false }
);

/**
 * Secondary "Ring mig upp" button next to a booking CTA. Opens a small form;
 * Teo gets a push and an email.
 */
export function CallbackButton({
  variant = "ghost",
  className,
  eventName = "callback_open",
}: {
  variant?: "primary" | "ghost" | "outline" | "dark";
  className?: string;
  /** GA4 event name, so a button in the booking form can be told apart. */
  eventName?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant={variant}
        className={className}
        aria-haspopup="dialog"
        onClick={() => {
          trackSiteEvent(eventName);
          setOpen(true);
        }}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="mr-2 size-4"
        >
          <path d="M5 4h3l1.5 4.5-2 1.2a11 11 0 0 0 6.8 6.8l1.2-2L20 16v3a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" />
        </svg>
        Ring mig upp
      </Button>
      {open ? (
        <CallbackDialog
          // The browser gives the focus back to this button when the dialog closes.
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
