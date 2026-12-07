"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/chat/Avatar";
import { ASSISTANT_NAME, TEAM_NAME } from "@/lib/chat/core";

/**
 * "Lumi speaks first": a small static bubble next to the launcher after 20 s
 * on a page (12 s on price and service pages). No AI call, once per browser
 * session, never while the chat is open or for a visitor who opened it before.
 * Text from Teo when the AI is off. No response-time promise anywhere.
 */

/** sessionStorage: the teaser was shown (or dismissed) in this session. */
const SEEN_KEY = "sp-chat-teaser";
/** localStorage: the visitor has opened the chat at some point (set by ChatWidget). */
export const OPENED_KEY = "sp-chat-opened";
/** localStorage key of the chat itself (ChatWidget). A stored chat means it was used. */
const CHAT_STORE_KEY = "sp-chat-v1";

const PRICE_PAGES = new Set(["priser"]);
const SERVICE_PAGES = new Set(["stralkastarpolering", "stralkastarrenovering", "ppf", "polering-ppf"]);
/** Pages where a nudge would be out of place. */
const QUIET_PAGES = new Set(["bokningsbekraftelse", "integritetspolicy", "villkor"]);

type Kind = "price" | "service" | "giftcard" | "area" | "default";

function firstSegment(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  // Pages are served under a hidden locale segment ("/sv/…") on the server.
  if (parts[0] === "sv" || parts[0] === "en") parts.shift();
  return parts[0] ?? "";
}

function kindOf(segment: string): Kind {
  if (PRICE_PAGES.has(segment)) return "price";
  if (SERVICE_PAGES.has(segment)) return "service";
  if (segment === "presentkort") return "giftcard";
  if (segment.startsWith("stralkastarpolering-")) return "area";
  return "default";
}

const TEXT_AI: Record<Kind, string> = {
  price: "Undrar du vad det kostar för din bil? Fråga mig, jag svarar direkt.",
  service: "Osäker på vilken behandling dina strålkastare behöver? Fråga mig här.",
  giftcard: "Vill du ge bort ett presentkort? Jag hjälper dig.",
  area: "Undrar du om vi kommer till dig? Fråga mig här.",
  default: "Hej! Har du frågor om dina strålkastare? Fråga mig här.",
};

/** Teo's words when the AI is off: no "direkt", no time promise. */
const TEXT_TEAM: Record<Kind, string> = {
  price: "Undrar du vad det kostar för din bil? Skriv till mig här.",
  service: "Osäker på vilken behandling dina strålkastare behöver? Skriv till mig här.",
  giftcard: "Vill du ge bort ett presentkort? Skriv till mig, så hjälper jag dig.",
  area: "Undrar du om vi kommer till dig? Skriv till mig här.",
  default: "Hej! Har du frågor om dina strålkastare? Skriv till mig här.",
};

function readFlag(storage: "local" | "session", key: string): boolean {
  try {
    return Boolean((storage === "local" ? localStorage : sessionStorage).getItem(key));
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Blocked storage: the teaser still shows at most once per page load.
  }
}

/** True when the teaser must not appear: seen this session, or the chat was opened or used before. */
function blocked(): boolean {
  return readFlag("session", SEEN_KEY) || readFlag("local", OPENED_KEY) || readFlag("local", CHAT_STORE_KEY);
}

function track(event: string) {
  const w = window as unknown as { dataLayer?: unknown[] };
  w.dataLayer?.push({ event });
}

export function ChatTeaser({
  aiOn,
  gone,
  onOpen,
}: {
  aiOn: boolean;
  /** The chat was opened in this page view: the teaser never comes back. */
  gone: boolean;
  onOpen: () => void;
}) {
  const pathname = usePathname();
  const [text, setText] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);

  // The widget lives in the layout, so the timer restarts on every page.
  useEffect(() => {
    if (gone || text || blocked()) return;
    const segment = firstSegment(window.location.pathname || pathname || "/");
    if (QUIET_PAGES.has(segment)) return;
    const kind = kindOf(segment);
    const delay = kind === "price" || kind === "service" ? 12_000 : 20_000;
    let timer = 0;
    const fire = () => {
      // Wait for the tab to be in front; check again in case the chat was opened meanwhile.
      if (document.visibilityState !== "visible") {
        timer = window.setTimeout(fire, 2000);
        return;
      }
      if (blocked()) return;
      markSeen();
      track("chat_teaser_shown");
      setText((aiOn ? TEXT_AI : TEXT_TEAM)[kind]);
    };
    timer = window.setTimeout(fire, delay);
    return () => window.clearTimeout(timer);
  }, [pathname, gone, text, aiOn]);

  // The widget outlives navigation: a bubble shown on one page must not stay
  // up after the visitor moves to a page where a nudge is out of place.
  const quiet = QUIET_PAGES.has(firstSegment(pathname || "/"));
  if (!text || gone || closed || quiet) return null;

  const who = aiOn ? ASSISTANT_NAME : TEAM_NAME;
  return (
    <div className="spc-tease" role="complementary" aria-label={`Meddelande från ${who}`}>
      <button
        type="button"
        className="spc-tease-b"
        aria-controls="site-chat"
        onClick={() => {
          track("chat_teaser_click");
          onOpen();
        }}
      >
        <Avatar role={aiOn ? "ai" : "team"} />
        <span className="spc-c">
          <span className="spc-who">{who}</span>
          <span className="spc-tease-t">{text}</span>
        </span>
      </button>
      <button
        type="button"
        className="spc-tease-x"
        aria-label="Stäng meddelandet"
        onClick={() => {
          track("chat_teaser_dismiss");
          setClosed(true);
        }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M7 7l10 10M17 7 7 17" />
        </svg>
      </button>
    </div>
  );
}
