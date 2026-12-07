"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  CONSENT_UPDATED_EVENT,
  hasCurrentConsentAnswer,
} from "@/lib/analytics/consent";

const ChatWidget = dynamic(
  () => import("@/components/chat/ChatWidget").then((m) => ({ default: m.ChatWidget })),
  { ssr: false }
);

function consentAnswered(): boolean {
  // An answer to an older banner text is asked again, so wait for the new one.
  return hasCurrentConsentAnswer();
}

/**
 * Loads the chat after the page is idle and once the cookie banner has been
 * answered, so the launcher never sits on top of the banner (same corner).
 */
export function LazyChatWidget({ aiOn }: { aiOn: boolean }) {
  const [idle, setIdle] = useState(false);
  const [answered, setAnswered] = useState(false);
  // A "spc:open" photo event before the chat has loaded: load it now and hand
  // the request on, because no listener exists yet to catch the event itself.
  const [photoRequest, setPhotoRequest] = useState(0);

  useEffect(() => {
    let idleId: number | undefined;
    let timeoutId: number | undefined;
    const enable = () => setIdle(true);
    const schedule = () => {
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(enable, { timeout: 4000 });
      } else {
        timeoutId = window.setTimeout(enable, 2500);
      }
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });

    const check = () => setAnswered(consentAnswered());
    const frame = requestAnimationFrame(check);
    window.addEventListener(CONSENT_UPDATED_EVENT, check);
    window.addEventListener("storage", check);

    const onOpen = (event: Event) => {
      if ((event as CustomEvent<{ view?: string }>).detail?.view !== "photo") return;
      setIdle(true);
      setPhotoRequest(Date.now());
    };
    window.addEventListener("spc:open", onOpen);

    return () => {
      window.removeEventListener("spc:open", onOpen);
      cancelAnimationFrame(frame);
      window.removeEventListener("load", schedule);
      window.removeEventListener(CONSENT_UPDATED_EVENT, check);
      window.removeEventListener("storage", check);
      if (idleId !== undefined && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, []);

  if (!idle || (!answered && !photoRequest)) return null;
  return <ChatWidget aiOn={aiOn} photoRequest={photoRequest} />;
}
