"use client";

import { useEffect, useState } from "react";
import { BellRingIcon, XIcon } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { isIos, usePush } from "@/components/admin/chat/usePush";

const SNOOZE_KEY = "sp-admin-push-snooze";
const SNOOZE_DAYS = 7;

/**
 * A banner at the top of every admin page until this device gets chat and
 * booking notifications: one tap to turn them on, or (iPhone in Safari) how to
 * install the admin first. "Not now" hides it for a week on this device.
 */
export function PushPrompt() {
  const { support, subscribed, permission, busy, enable } = usePush({ countDevices: false });
  const [snoozed, setSnoozed] = useState(true);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    let until = 0;
    try {
      until = Number(localStorage.getItem(SNOOZE_KEY) ?? 0);
    } catch {
      // Storage blocked: show it.
    }
    const frame = requestAnimationFrame(() => {
      setSnoozed(until > Date.now());
      setIos(isIos());
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const snooze = () => {
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 86_400_000));
    } catch {
      // Hidden for this page view only.
    }
    setSnoozed(true);
  };

  if (snoozed || support === "checking" || support === "unsupported" || subscribed) return null;

  let text: string;
  let action: React.ReactNode = null;
  if (support === "install") {
    text = "To get a notification on this iPhone when a visitor asks for Teo: tap Share → Add to Home Screen, then open SP Admin from the new icon.";
  } else if (permission === "denied") {
    text = ios
      ? "Notifications are blocked. Turn them on in iPhone Settings → Notifications → SP Admin, then reopen the app."
      : "Notifications are blocked for this site. Allow them in the browser's site settings, then reload.";
  } else {
    text = ios
      ? "Get a notification on this iPhone when a visitor asks for Teo or books on the website."
      : "Get a notification on this device when a visitor asks for Teo or books on the website.";
    action = (
      <Button size="sm" disabled={busy} onClick={() => void enable()}>
        Turn on notifications
      </Button>
    );
  }

  return (
    <div className="mb-5 flex items-start gap-3 rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm" role="status">
      <BellRingIcon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1 space-y-2">
        <p>{text}</p>
        {action}
      </div>
      <button
        type="button"
        onClick={snooze}
        className="-m-1 rounded-md p-1 text-muted-foreground hover:text-foreground"
        aria-label="Not now"
        title="Not now"
      >
        <XIcon className="size-4" aria-hidden />
      </button>
    </div>
  );
}
