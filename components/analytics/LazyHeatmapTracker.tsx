"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  CONSENT_UPDATED_EVENT,
  hasFirstPartyAnalyticsConsent,
} from "@/lib/analytics/consent";

const HeatmapTracker = dynamic(
  () =>
    import("@/components/analytics/HeatmapTracker").then((m) => ({
      default: m.HeatmapTracker,
    })),
  { ssr: false }
);

/**
 * Idle-loads the heatmap (clicks, scroll, cursor, typed form text) only once
 * the visitor has ticked Analys in the cookie banner. Without that the script
 * is never downloaded and nothing is sent. Accepting mid-visit starts it;
 * withdrawing unmounts it, and it then drops its queue instead of sending.
 */
export function LazyHeatmapTracker() {
  const [idleReady, setIdleReady] = useState(false);
  const [consent, setConsent] = useState(false);

  useEffect(() => {
    let idleId: number | undefined;
    let timeoutId: number | undefined;
    let cancelled = false;

    const enable = () => {
      if (!cancelled) setIdleReady(true);
    };

    const schedule = () => {
      const ric = window.requestIdleCallback;
      if (typeof ric === "function") {
        idleId = ric(() => enable(), { timeout: 3000 });
      } else {
        timeoutId = window.setTimeout(enable, 3000);
      }
    };

    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });

    const check = () => {
      if (!cancelled) setConsent(hasFirstPartyAnalyticsConsent());
    };
    const frame = requestAnimationFrame(check);
    window.addEventListener(CONSENT_UPDATED_EVENT, check);
    window.addEventListener("storage", check);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("load", schedule);
      window.removeEventListener(CONSENT_UPDATED_EVENT, check);
      window.removeEventListener("storage", check);
      if (idleId !== undefined && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, []);

  if (!idleReady || !consent) return null;
  return <HeatmapTracker />;
}
