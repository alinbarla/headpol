"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, Phone, Send, X } from "lucide-react";
import {
  ASSISTANT_NAME,
  MAX_TEXT,
  TEAM_NAME,
  newChatId,
  type ChatLine,
  type ChatStatus,
} from "@/lib/chat/core";
import { selectBookingService } from "@/lib/bookingNav";
import { bookingUrl, getProduct, isProductId } from "@/lib/products";
import { CONTACT_PHONE, CONTACT_PHONE_DISPLAY } from "@/lib/booking";

/**
 * Website chat: the AI receptionist answers first, "Prata med Teo" (or the
 * AI itself) hands the chat to Teo, whose replies arrive by polling.
 */

const STORE_KEY = "sp-chat-v1";
const PHONE_HREF = `tel:${CONTACT_PHONE}`;

type Stored = {
  visitor: string;
  chat: string | null;
  status: ChatStatus;
  lines: ChatLine[];
  unread: boolean;
};

const GREETING_AI = `Hej! Jag är ${ASSISTANT_NAME}, en AI-assistent för Strålkastarpolering. Fråga om pris, lediga tider eller hur det går till, så hjälper jag dig att boka. Vill du hellre prata med ${TEAM_NAME}? Tryck på knappen nedan.`;
/** Without the AI every chat goes straight to Teo, so promise nothing instant. */
const GREETING_TEAM = `Hej! Skriv din fråga så svarar ${TEAM_NAME} här i chatten så snart han kan. Lämna gärna ditt telefonnummer så ringer han upp dig.`;

const QUICK = ["Vad kostar det?", "Lediga tider", "Hur lång tid tar det?", "Var finns ni?"];

function load(): Stored & { stored: boolean } {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) ?? "null") as Partial<Stored> | null;
    if (raw && typeof raw.visitor === "string") {
      return {
        visitor: raw.visitor,
        chat: typeof raw.chat === "string" ? raw.chat : null,
        status: (raw.status as ChatStatus) ?? "ai",
        lines: Array.isArray(raw.lines) ? raw.lines.slice(-80) : [],
        unread: Boolean(raw.unread),
        stored: true,
      };
    }
  } catch {
    // Blocked or broken storage: start fresh.
  }
  return { visitor: newChatId(), chat: null, status: "ai", lines: [], unread: false, stored: false };
}

function save(state: Stored) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({ ...state, lines: state.lines.slice(-80) }));
  } catch {
    // Private mode: the chat still works for this page view.
  }
}

function track(event: string) {
  const w = window as unknown as { dataLayer?: unknown[] };
  w.dataLayer?.push({ event });
}

function mergeLines(current: ChatLine[], incoming: ChatLine[]): ChatLine[] {
  const byId = new Map<number, ChatLine>();
  for (const line of current) if (line.id > 0) byId.set(line.id, line);
  for (const line of incoming) byId.set(line.id, line);
  const pending = current.filter((line) => line.id < 0);
  return [...byId.values()].sort((a, b) => a.id - b.id).concat(pending);
}

/**
 * Poll cursor: the newest line not written by the visitor. The visitor's own
 * lines come back from POST, so using them could skip a reply Teo wrote just
 * before them.
 */
function lastId(lines: ChatLine[]): number {
  return lines.reduce((max, line) => (line.role !== "visitor" && line.id > max ? line.id : max), 0);
}

export function ChatWidget({ aiOn }: { aiOn: boolean }) {
  const [state, setState] = useState<Stored | null>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const stateRef = useRef<Stored | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const openRef = useRef(false);
  /** Nothing is written to the browser until the visitor first uses the chat. */
  const persisted = useRef(false);
  /** Last new line or send; polling slows down as this ages. */
  const lastActivity = useRef(0);

  const update = useCallback((fn: (prev: Stored) => Stored) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      stateRef.current = next;
      if (persisted.current || next.chat || next.lines.length) {
        persisted.current = true;
        save(next);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const { stored, ...initial } = load();
    persisted.current = stored;
    stateRef.current = initial;
    lastActivity.current = Date.now();
    const frame = requestAnimationFrame(() => setState(initial));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Keep the newest line in view.
  useEffect(() => {
    if (open && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [open, state?.lines.length, typing, busy]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Poll while Teo has the chat (3 s open, 30 s closed). With the AI, poll
  // slowly only while the panel is open, in case Teo joins. Paused when hidden.
  const status = state?.status;
  const chatId = state?.chat;
  useEffect(() => {
    if (!chatId || status === "closed") return;
    if (status === "ai" && !open) return;
    const withTeo = status === "waiting" || status === "human";
    // Back off as the chat goes quiet, so a forgotten tab costs little.
    const delay = () => {
      if (!withTeo) return 15000;
      const idle = Date.now() - lastActivity.current;
      if (openRef.current) return idle < 120_000 ? 3000 : idle < 600_000 ? 8000 : 30000;
      return idle < 600_000 ? 30000 : 60000;
    };
    let stopped = false;
    let timer: number | undefined;
    const tick = async () => {
      if (stopped) return;
      if (document.visibilityState === "visible") {
        const current = stateRef.current;
        if (current?.chat) {
          try {
            const params = new URLSearchParams({
              visitor: current.visitor,
              chat: current.chat,
              after: String(lastId(current.lines)),
            });
            const res = await fetch(`/api/chat?${params}`, { cache: "no-store" });
            if (res.ok) {
              const data = (await res.json()) as { status: ChatStatus; lines: ChatLine[]; typing: boolean };
              setTyping(Boolean(data.typing));
              if (data.lines.length || data.status !== current.status) {
                lastActivity.current = Date.now();
                const fromTeo = data.lines.some((line) => line.role === "team");
                update((prev) => ({
                  ...prev,
                  status: data.status,
                  lines: mergeLines(prev.lines, data.lines),
                  unread: prev.unread || (fromTeo && !openRef.current),
                }));
              }
            } else if (res.status === 404) {
              update((prev) => ({ ...prev, chat: null, status: "ai", lines: [] }));
            }
          } catch {
            // Offline for a moment: try again next tick.
          }
        }
      }
      if (!stopped) timer = window.setTimeout(tick, delay());
    };
    timer = window.setTimeout(tick, withTeo ? 1500 : 15000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        window.clearTimeout(timer);
        timer = window.setTimeout(tick, 300);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [chatId, status, open, update]);

  useEffect(() => {
    openRef.current = open;
    if (open) update((prev) => (prev.unread ? { ...prev, unread: false } : prev));
  }, [open, update]);

  const post = useCallback(
    async (action: "message" | "human", body: string) => {
      const current = stateRef.current;
      if (!current || busy) return;
      setNotice(null);
      lastActivity.current = Date.now();
      const tempId = -Date.now();
      if (body) {
        update((prev) => ({
          ...prev,
          lines: [...prev.lines, { id: tempId, role: "visitor", text: body, at: new Date().toISOString() }],
        }));
      }
      setBusy(true);
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visitor: current.visitor,
            chat: current.chat,
            action,
            text: body,
            page: window.location.pathname,
          }),
        });
        const data = (await res.json().catch(() => null)) as
          | { chat: string; status: ChatStatus; lines: ChatLine[] }
          | { error: { code: string; message: string } }
          | null;
        if (!res.ok || !data || "error" in data) {
          const error = data && "error" in data ? data.error : null;
          if (error?.code === "off") setHidden(true);
          update((prev) => ({ ...prev, lines: prev.lines.filter((line) => line.id !== tempId) }));
          if (body) setText(body);
          setNotice(error?.message ?? "Något gick fel. Försök igen om en stund.");
          if (error?.code === "gone") update((prev) => ({ ...prev, status: "closed" }));
          return;
        }
        update((prev) => ({
          ...prev,
          chat: data.chat,
          status: data.status,
          lines: mergeLines(
            prev.lines.filter((line) => line.id !== tempId),
            data.lines
          ),
        }));
        if (data.lines.some((line) => line.book)) track("chat_booking_suggested");
      } catch {
        update((prev) => ({ ...prev, lines: prev.lines.filter((line) => line.id !== tempId) }));
        if (body) setText(body);
        setNotice("Ingen anslutning. Försök igen.");
      } finally {
        setBusy(false);
      }
    },
    [busy, update]
  );

  const send = (value: string) => {
    const body = value.trim().slice(0, MAX_TEXT);
    if (!body || busy) return;
    setText("");
    track("chat_message");
    void post("message", body);
  };

  const askTeo = () => {
    track("chat_ask_human");
    void post("human", "");
  };

  const restart = () => {
    setNotice(null);
    setTyping(false);
    update((prev) => ({ ...prev, chat: null, status: "ai", lines: [] }));
  };

  const book = (id: string) => {
    if (!isProductId(id)) return;
    track("chat_booking_click");
    if (window.matchMedia("(max-width: 767px)").matches) setOpen(false);
    if (!selectBookingService(id)) window.location.assign(bookingUrl(id));
  };

  if (!state || hidden) return null;

  const withTeo = state.status === "waiting" || state.status === "human";
  const closed = state.status === "closed";
  // Teo's inbox look: Teo has the chat, or there is no AI at all.
  const teoMode = withTeo || !aiOn;
  const showQuick = aiOn && state.lines.length === 0 && !busy;

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        onClick={() => {
          setOpen((value) => !value);
          if (!open) track("chat_open");
        }}
        aria-expanded={open}
        aria-controls="site-chat"
        aria-label={open ? "Stäng chatten" : "Öppna chatten"}
        className={`fixed right-4 bottom-4 z-40 flex h-14 items-center justify-center gap-2 rounded-full bg-beam font-semibold max-md:w-14 md:px-5 text-void shadow-[0_8px_30px_rgba(0,0,0,0.45)] transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:right-6 md:bottom-6 ${open ? "max-md:hidden" : ""}`}
      >
        {open ? <X className="h-5 w-5" aria-hidden /> : <MessageCircle className="h-5 w-5" aria-hidden />}
        <span className="text-sm max-md:sr-only">{open ? "Stäng" : "Chatta med oss"}</span>
        {state.unread && !open ? (
          <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full border-2 border-void bg-red-500" aria-label="Nytt svar" />
        ) : null}
      </button>

      {open ? (
        <div
          id="site-chat"
          role="dialog"
          aria-modal="false"
          aria-label="Chatt med Strålkastarpolering"
          className="fixed inset-x-0 bottom-0 z-50 flex h-[85dvh] flex-col overflow-hidden rounded-t-2xl border border-white/10 bg-[#161616] text-white shadow-2xl md:inset-x-auto md:right-6 md:bottom-24 md:h-[600px] md:max-h-[calc(100dvh-8rem)] md:w-[390px] md:rounded-2xl"
        >
          <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-beam text-sm font-bold text-void">
              {teoMode ? "T" : "L"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {teoMode ? `${TEAM_NAME} · Strålkastarpolering` : `${ASSISTANT_NAME} · AI-assistent`}
              </p>
              <p className="truncate text-xs text-white/60">
                {withTeo
                  ? state.status === "human"
                    ? `${TEAM_NAME} svarar i chatten`
                    : `Väntar på ${TEAM_NAME} – vi svarar så snart vi kan`
                  : aiOn
                    ? "Svarar direkt, dygnet runt"
                    : `${TEAM_NAME} svarar så snart han kan`}
              </p>
            </div>
            <a
              href={PHONE_HREF}
              onClick={() => track("chat_call_click")}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white/80 hover:bg-white/10"
              aria-label={`Ring ${CONTACT_PHONE_DISPLAY}`}
            >
              <Phone className="h-4 w-4" aria-hidden />
            </a>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                launcherRef.current?.focus();
              }}
              className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
              aria-label="Stäng chatten"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            <Bubble role="ai" text={aiOn ? GREETING_AI : GREETING_TEAM} />
            {state.lines.map((line) => (
              <div key={line.id}>
                <Bubble role={line.role} text={line.text} />
                {line.book && isProductId(line.book) ? (
                  <button
                    type="button"
                    onClick={() => book(line.book as string)}
                    className="mt-2 ml-1 rounded-full bg-beam px-4 py-2 text-sm font-semibold text-void hover:brightness-95"
                  >
                    Boka {getProduct(line.book).nameSv} – {getProduct(line.book).priceLabel}
                  </button>
                ) : null}
              </div>
            ))}
            {busy && !teoMode ? <Dots label={`${ASSISTANT_NAME} skriver…`} /> : null}
            {busy && teoMode ? <Dots label="Skickar…" /> : null}
            {typing && withTeo ? <Dots label={`${TEAM_NAME} skriver…`} /> : null}
            {showQuick ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {QUICK.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => send(q)}
                    className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/85 hover:border-beam hover:text-beam"
                  >
                    {q}
                  </button>
                ))}
              </div>
            ) : null}
            {notice ? <p className="text-center text-xs text-red-300">{notice}</p> : null}
          </div>

          {closed ? (
            <div className="border-t border-white/10 p-4 text-center">
              <p className="mb-3 text-sm text-white/70">Chatten är avslutad.</p>
              <button
                type="button"
                onClick={restart}
                className="rounded-full bg-beam px-5 py-2 text-sm font-semibold text-void"
              >
                Starta en ny chatt
              </button>
            </div>
          ) : (
            <form
              className="border-t border-white/10 p-3"
              onSubmit={(event) => {
                event.preventDefault();
                send(text);
              }}
            >
              <div className="flex items-end gap-2">
                <label htmlFor="site-chat-input" className="sr-only">
                  Skriv ett meddelande
                </label>
                <textarea
                  id="site-chat-input"
                  ref={inputRef}
                  rows={1}
                  value={text}
                  maxLength={MAX_TEXT}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      send(text);
                    }
                  }}
                  placeholder="Skriv ditt meddelande…"
                  className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-white/15 bg-black/40 px-3 py-2.5 text-base text-white placeholder:text-white/40 focus:border-beam focus:outline-none md:text-sm"
                />
                <button
                  type="submit"
                  disabled={busy || !text.trim()}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-beam text-void disabled:opacity-40"
                  aria-label="Skicka"
                >
                  <Send className="h-4 w-4" aria-hidden />
                </button>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-white/50">
                {teoMode ? (
                  <span>Lämna gärna ditt nummer så ringer {TEAM_NAME} upp.</span>
                ) : (
                  <button
                    type="button"
                    onClick={askTeo}
                    disabled={busy}
                    className="font-medium text-white/80 underline underline-offset-2 hover:text-beam"
                  >
                    Prata med {TEAM_NAME} i stället
                  </button>
                )}
                <Link href="/integritetspolicy" className="shrink-0 hover:text-white/80">
                  Integritet
                </Link>
              </div>
            </form>
          )}
        </div>
      ) : null}
    </>
  );
}

function Bubble({ role, text }: { role: ChatLine["role"]; text: string }) {
  if (role === "system") {
    return <p className="px-4 text-center text-xs leading-relaxed text-white/60">{text}</p>;
  }
  const mine = role === "visitor";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
          mine ? "rounded-br-md bg-beam text-void" : "rounded-bl-md bg-white/[0.07] text-white/90"
        }`}
      >
        {role === "team" ? <span className="mb-0.5 block text-[11px] font-semibold text-beam">{TEAM_NAME}</span> : null}
        {text}
      </div>
    </div>
  );
}

function Dots({ label }: { label: string }) {
  return (
    <p className="flex items-center gap-2 text-xs text-white/55" role="status">
      <span className="inline-flex gap-1" aria-hidden>
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-white/60 [animation-delay:-0.2s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-white/60 [animation-delay:-0.1s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-white/60" />
      </span>
      {label}
    </p>
  );
}
