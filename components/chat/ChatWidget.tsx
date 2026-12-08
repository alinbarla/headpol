"use client";

import { countFunnelStep } from "@/lib/analytics/funnelClient";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import "./chat.css";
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
import { Avatar, Chevron } from "@/components/chat/Avatar";
import { CallbackForm } from "@/components/chat/CallbackForm";
import { PhotoPickError, resizePhoto } from "@/components/chat/resizePhoto";
import { PHOTO_PLACEHOLDER } from "@/lib/chat/photo";
import { ChatTeaser, OPENED_KEY } from "@/components/chat/ChatTeaser";

/**
 * Website chat: the AI receptionist answers first, "Prata med Teo" (or the
 * AI itself) hands the chat to Teo, whose replies arrive by polling. The ⋮
 * menu also has "Ring mig upp" (a callback form inside the panel), and a
 * static teaser bubble can greet the visitor once per session (ChatTeaser).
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

// Like Digly: no response time anywhere, the header says Online.
const GREETING_AI = `Hej! Jag är ${ASSISTANT_NAME}, AI-assistent hos Strålkastarpolering. Fråga om pris, lediga tider eller hur det går till, så hjälper jag dig att boka.`;
const GREETING_TEAM = `Hej! Jag heter ${TEAM_NAME}. Skriv din fråga här, så svarar jag dig i chatten.`;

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

const PHOTO_CAPTION_MAX = 300;

/** Small camera outline used on the attach button, the chips and the photo step. */
function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.2-1.8A1 1 0 0 1 9.5 4.8h5a1 1 0 0 1 .8.4L16.5 7h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
      <circle cx="12" cy="13" r="3.4" />
    </svg>
  );
}

/**
 * `photoRequest` changes whenever a "spc:open" photo event arrives while the
 * widget is being loaded (LazyChatWidget keeps it), so no click is lost.
 */
export function ChatWidget({ aiOn, photoRequest = 0 }: { aiOn: boolean; photoRequest?: number }) {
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
  const rootRef = useRef<HTMLDivElement | null>(null);
  const moreRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menu, setMenu] = useState(false);
  /** "chat" or the "Ring mig upp" form inside the panel. */
  const [view, setView] = useState<"chat" | "callback" | "photo">("chat");
  // The photo step: the resized picture waiting to be sent, its caption, and
  // local previews of photos sent in this page view (the server never hands a
  // visitor a link, so after a reload a sent photo shows as a small note).
  const [picked, setPicked] = useState<{ blob: Blob; url: string } | null>(null);
  const [caption, setCaption] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<number, string>>({});
  const fileRef = useRef<HTMLInputElement | null>(null);
  const previewUrls = useRef<string[]>([]);
  /** The chat was opened in this page view, so the teaser stays away. */
  const [teaserGone, setTeaserGone] = useState(false);
  const openRef = useRef(false);
  /**
   * The chat itself is not written to the browser until the visitor first uses
   * it. (Separately, opening the chat sets the small "sp-chat-opened" flag and
   * the teaser sets "sp-chat-teaser" in sessionStorage when it shows.)
   */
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

  useEffect(() => {
    const urls = previewUrls.current;
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, []);

  const lastOpenEvent = useRef(0);

  /** Opens the panel on the photo step (the ⋮ menu, the camera button, a chip, SendPhotoButton). */
  const openPhoto = useCallback(() => {
    const current = stateRef.current;
    if (!current) return;
    setMenu(false);
    setNotice(null);
    setPhotoErr(null);
    if (current.status === "closed") {
      // The old chat is over: a photo starts a fresh one.
      setTyping(false);
      update((prev) => ({ ...prev, chat: null, status: "ai", lines: [] }));
    }
    setView("photo");
    setOpen(true);
    setTeaserGone(true);
    track("chat_photo_open");
  }, [update]);

  useEffect(() => {
    const onOpen = (event: Event) => {
      if ((event as CustomEvent<{ view?: string }>).detail?.view !== "photo") return;
      lastOpenEvent.current = Date.now();
      openPhoto();
    };
    window.addEventListener("spc:open", onOpen);
    return () => window.removeEventListener("spc:open", onOpen);
  }, [openPhoto]);

  const handledRequest = useRef(0);
  const ready = state !== null;
  useEffect(() => {
    if (!ready || photoRequest <= handledRequest.current) return;
    handledRequest.current = photoRequest;
    if (Date.now() - lastOpenEvent.current < 1000) return; // the widget's own listener already opened it
    const frame = requestAnimationFrame(openPhoto);
    return () => cancelAnimationFrame(frame);
  }, [ready, photoRequest, openPhoto]);

  // Keep the newest line in view.
  useEffect(() => {
    if (open && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [open, view, state?.lines.length, typing, busy]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (menuRef.current && !menuRef.current.hidden) {
        setMenu(false);
        moreRef.current?.focus();
        return;
      }
      setOpen(false);
      launcherRef.current?.focus();
    };
    // A click outside the chat minimises it on a desktop, and closes the menu.
    const onDown = (event: PointerEvent) => {
      const path = event.composedPath();
      if (menuRef.current && !path.includes(menuRef.current) && moreRef.current && !path.includes(moreRef.current)) setMenu(false);
      if (window.innerWidth >= 600 && rootRef.current && !path.includes(rootRef.current)) {
        setMenu(false);
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [open]);

  // Opening the menu puts the focus on its first item.
  useEffect(() => {
    if (menu) menuRef.current?.querySelector<HTMLElement>("button:not(:disabled), a")?.focus();
  }, [menu]);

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
    countFunnelStep("chat_message_sent");
    void post("message", body);
  };

  const askTeo = () => {
    track("chat_ask_human");
    void post("human", "");
  };

  const clearPicked = () => {
    setPicked((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
    if (fileRef.current) fileRef.current.value = "";
  };

  const onPick = async (file: File | undefined) => {
    if (!file) return;
    setPhotoErr(null);
    try {
      const blob = await resizePhoto(file);
      setPicked((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return { blob, url: URL.createObjectURL(blob) };
      });
    } catch (error) {
      const reason = error instanceof PhotoPickError ? error.reason : "decode";
      setPhotoErr(
        reason === "big"
          ? "Bilden är för stor. Välj en annan bild eller ta en ny."
          : reason === "type"
            ? "Välj en bild (JPEG, PNG eller WebP)."
            : "Bilden gick inte att läsa. Prova en annan bild."
      );
      clearPicked();
    }
  };

  const sendPhoto = async () => {
    const current = stateRef.current;
    if (!current || !picked || photoBusy) return;
    setPhotoBusy(true);
    setPhotoErr(null);
    lastActivity.current = Date.now();
    try {
      const form = new FormData();
      form.set("visitor", current.visitor);
      if (current.chat) form.set("chat", current.chat);
      form.set("text", caption.trim().slice(0, PHOTO_CAPTION_MAX));
      form.set("page", window.location.pathname);
      form.set("file", picked.blob, "bild.jpg");
      const res = await fetch("/api/chat/photo", { method: "POST", body: form });
      const data = (await res.json().catch(() => null)) as
        | { chat: string; status: ChatStatus; lines: ChatLine[] }
        | { error: { code: string; message: string } }
        | null;
      if (!res.ok || !data || "error" in data) {
        const error = data && "error" in data ? data.error : null;
        if (error?.code === "off") setHidden(true);
        setPhotoErr(error?.message ?? "Något gick fel. Försök igen om en stund.");
        return;
      }
      // Keep the local picture for the sent line; the object URL lives until the page closes.
      const sent = data.lines.find((line) => line.photo);
      if (sent) {
        previewUrls.current.push(picked.url);
        setPreviews((prev) => ({ ...prev, [sent.id]: picked.url }));
      } else {
        URL.revokeObjectURL(picked.url);
      }
      setPicked(null);
      setCaption("");
      if (fileRef.current) fileRef.current.value = "";
      update((prev) => ({
        ...prev,
        chat: data.chat,
        status: data.status,
        lines: mergeLines(prev.lines, data.lines),
      }));
      track("chat_photo_sent");
      setView("chat");
    } catch {
      setPhotoErr("Ingen anslutning. Försök igen.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const restart = () => {
    setView("chat");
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


  // The ⋮ menu: arrow keys move between its items.
  const menuKeys = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), a") ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    items[(i + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
  };

  // On a phone, a swipe down on the handle or the header minimises the sheet.
  const swipeStart = useRef(-1);
  const swipe = {
    onPointerDown: (event: React.PointerEvent) => {
      swipeStart.current = event.pointerType === "mouse" ? -1 : event.clientY;
    },
    onPointerUp: (event: React.PointerEvent) => {
      if (swipeStart.current >= 0 && event.clientY - swipeStart.current > 48) {
        setMenu(false);
        setOpen(false);
      }
      swipeStart.current = -1;
    },
  };

  if (!state || hidden) return null;

  const withTeo = state.status === "waiting" || state.status === "human";
  const closed = state.status === "closed";
  const showQuick = aiOn && state.lines.length === 0 && !busy && !closed;
  const title = aiOn ? ASSISTANT_NAME : TEAM_NAME;
  const online = aiOn ? `Online · ${ASSISTANT_NAME} och ${TEAM_NAME}` : "Online · Strålkastarpolering";
  const typingWho: "ai" | "team" | null = busy && aiOn && !withTeo ? "ai" : typing && withTeo ? "team" : null;

  const setOpenTo = (on: boolean, focusLauncher = true) => {
    setMenu(false);
    setOpen(on);
    if (on) {
      track("chat_open");
      countFunnelStep("chat_opened");
      setTeaserGone(true);
      try {
        // Functional flag only: the teaser never shows again for this browser.
        localStorage.setItem(OPENED_KEY, "1");
      } catch {
        // Blocked storage: the teaser is still once per session.
      }
    } else if (focusLauncher) launcherRef.current?.focus({ preventScroll: true });
  };

  const showCallback = () => {
    setMenu(false);
    setView("callback");
    track("chat_callback_open");
  };

  return (
    <div ref={rootRef} className={`spc${open ? " is-open" : ""}${state.unread && !open ? " has-unread" : ""}`}>
      <section
        id="site-chat"
        className="spc-panel"
        role="dialog"
        aria-modal="false"
        aria-labelledby="spc-t"
        inert={!open}
      >
        <button className="spc-grab" type="button" aria-label="Minimera chatten" onClick={() => setOpenTo(false)} />
        <header className="spc-head" {...swipe}>
          <span className="spc-avs" aria-hidden="true">
            {aiOn ? <Avatar role="ai" /> : null}
            <Avatar role="team" />
          </span>
          <p className="spc-t" id="spc-t">
            {title}
          </p>
          <button
            ref={moreRef}
            className="spc-ib"
            type="button"
            aria-label="Fler val"
            aria-haspopup="menu"
            aria-expanded={menu}
            aria-controls="spc-menu"
            onClick={() => setMenu((value) => !value)}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="12" cy="5.5" r="1.6" />
              <circle cx="12" cy="12" r="1.6" />
              <circle cx="12" cy="18.5" r="1.6" />
            </svg>
          </button>
          <button className="spc-ib" type="button" aria-label="Minimera chatten" onClick={() => setOpenTo(false)}>
            <Chevron />
          </button>
          <div ref={menuRef} className="spc-menu" id="spc-menu" role="menu" aria-label="Fler val" hidden={!menu} onKeyDown={menuKeys}>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenu(false);
                restart();
                inputRef.current?.focus();
              }}
            >
              Ny chatt
            </button>
            {aiOn ? (
              <button
                type="button"
                role="menuitem"
                disabled={withTeo || busy}
                onClick={() => {
                  setMenu(false);
                  askTeo();
                }}
              >
                Prata med {TEAM_NAME}
              </button>
            ) : null}
            <button type="button" role="menuitem" onClick={openPhoto}>
              Skicka en bild
            </button>
            <button type="button" role="menuitem" onClick={showCallback}>
              Ring mig upp
            </button>
            <a role="menuitem" href={PHONE_HREF} onClick={() => { track("chat_call_click"); countFunnelStep("phone_clicked"); }}>
              Ring {CONTACT_PHONE_DISPLAY}
            </a>
          </div>
          <svg className="spc-wave" viewBox="0 0 360 16" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 16V8c48 7 96 8 150 3S260 0 310 3s40 5 50 6v7z" />
          </svg>
        </header>
        <p className="spc-on">
          <i aria-hidden="true" />
          {online}
        </p>

        {view === "photo" ? (
          <div className="spc-body">
            <button type="button" className="spc-back" onClick={() => setView("chat")}>
              <Chevron />
              Tillbaka till chatten
            </button>
            <h2 className="spc-cb-t">Skicka en bild</h2>
            <p className="spc-cb-sub">
              Helt frivilligt. Visa strålkastarna så ser {TEAM_NAME} hur de ser ut. Bilden går direkt till {TEAM_NAME}, som tittar på den
              själv.{aiOn ? ` ${ASSISTANT_NAME} kan inte se bilder.` : ""}
            </p>
            <input
              ref={fileRef}
              className="spc-hp"
              type="file"
              accept="image/*"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => void onPick(event.target.files?.[0])}
            />
            {picked ? (
              <figure className="spc-prev">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={picked.url} alt="Förhandsvisning av bilden du skickar" />
                <button type="button" className="spc-prev-x" onClick={() => fileRef.current?.click()}>
                  Byt bild
                </button>
              </figure>
            ) : (
              <button type="button" className="spc-pick" onClick={() => fileRef.current?.click()}>
                <CameraIcon />
                Ta eller välj en bild
              </button>
            )}
            <label className="spc-field" htmlFor="spc-photo-text">
              Något du vill tillägga? <small>(valfritt)</small>
            </label>
            <textarea
              id="spc-photo-text"
              className="spc-input"
              rows={2}
              value={caption}
              maxLength={PHOTO_CAPTION_MAX}
              onChange={(event) => setCaption(event.target.value)}
            />
            {photoErr ? (
              <p className="spc-sys is-err" role="alert">
                {photoErr}
              </p>
            ) : null}
            <button
              type="button"
              className="spc-cta"
              aria-disabled={!picked || photoBusy || undefined}
              onClick={() => void sendPhoto()}
            >
              {photoBusy ? "Skickar…" : "Skicka bilden"}
            </button>
            <p className="spc-cb-priv">
              Bilden förminskas och platsdata tas bort innan den skickas. Bara {TEAM_NAME} ser den.{" "}
              <Link href="/integritetspolicy">Integritet</Link>
            </p>
          </div>
        ) : view === "callback" ? (
          <div className="spc-body">
            <button type="button" className="spc-back" onClick={() => setView("chat")}>
              <Chevron />
              Tillbaka till chatten
            </button>
            <h2 className="spc-cb-t">Ring mig upp</h2>
            <CallbackForm source="chat" onDone={() => setView("chat")} doneLabel="Tillbaka till chatten" />
          </div>
        ) : (
          <>
            <div ref={listRef} className="spc-body">
              <ol className="spc-log" role="log" aria-live="polite" aria-label="Meddelanden">
                <Line role={aiOn ? "ai" : "team"} text={aiOn ? GREETING_AI : GREETING_TEAM} />
                {state.lines.map((line) => (
                  <Line key={line.id} role={line.role} text={line.text} photo={line.photo} photoSrc={previews[line.id]}>
                    {line.book && isProductId(line.book) ? (
                      <button type="button" className="spc-book" onClick={() => book(line.book as string)}>
                        Boka {getProduct(line.book).nameSv} – {getProduct(line.book).priceLabel}
                      </button>
                    ) : null}
                    {line.suggestPhoto ? (
                      <button type="button" className="spc-book" onClick={openPhoto}>
                        Skicka en bild
                      </button>
                    ) : null}
                  </Line>
                ))}
                {notice ? <li className="spc-sys is-err">{notice}</li> : null}
                {closed ? (
                  <>
                    <li className="spc-sys">Chatten är avslutad.</li>
                    <li style={{ display: "grid" }}>
                      <button type="button" className="spc-restart" onClick={restart}>
                        Starta en ny chatt
                      </button>
                    </li>
                  </>
                ) : null}
              </ol>
              {showQuick ? (
                <div className="spc-chips">
                  {QUICK.map((q) => (
                    <button key={q} type="button" onClick={() => send(q)}>
                      {q}
                    </button>
                  ))}
                  <button type="button" onClick={openPhoto}>
                    Skicka en bild
                  </button>
                </div>
              ) : null}
              {typingWho ? (
                <div className={`spc-typing${typingWho === "team" ? " is-team" : ""}`} role="status">
                  <Avatar role={typingWho} />
                  <span className="spc-c">
                    <span className="spc-who">{typingWho === "ai" ? `${ASSISTANT_NAME} skriver…` : `${TEAM_NAME} skriver…`}</span>
                    <span className="spc-b spc-dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                  </span>
                </div>
              ) : null}
            </div>

            {closed ? null : (
              <form
                className="spc-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  send(text);
                }}
              >
                <textarea
                  ref={inputRef}
                  className="spc-in"
                  rows={1}
                  value={text}
                  maxLength={MAX_TEXT}
                  aria-label="Meddelande"
                  enterKeyHint="send"
                  placeholder="Skriv ett meddelande…"
                  onChange={(event) => {
                    setText(event.target.value);
                    const el = event.target;
                    el.style.height = "auto";
                    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      send(text);
                    }
                  }}
                />
                <button className="spc-attach" type="button" aria-label="Skicka en bild" title="Skicka en bild" onClick={openPhoto}>
                  <CameraIcon />
                </button>
                <button className="spc-send" type="submit" aria-label="Skicka" aria-disabled={busy || undefined}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h13M12.5 6l6 6-6 6" />
                  </svg>
                </button>
              </form>
            )}
          </>
        )}
        <p className="spc-note">
          {aiOn
            ? `${ASSISTANT_NAME} är vår AI-assistent. Vill du prata med ${TEAM_NAME}, säg bara till.`
            : "Lämna gärna ditt nummer, så ringer vi upp."}{" "}
          <Link href="/integritetspolicy">Integritet</Link>
        </p>
      </section>

      <ChatTeaser aiOn={aiOn} gone={teaserGone || open} onOpen={() => setOpenTo(true)} />

      <button
        ref={launcherRef}
        className="spc-launch"
        type="button"
        aria-expanded={open}
        aria-controls="site-chat"
        aria-label={open ? "Minimera chatten" : state.unread ? "Öppna chatten, nytt meddelande" : "Öppna chatten"}
        onClick={() => setOpenTo(!open, false)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 11.5a8 8 0 0 1-11.7 7.1L4 19.8l1.2-4A8 8 0 1 1 20 11.5z" />
          <path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" strokeWidth="2.6" />
        </svg>
        <Chevron />
        <i className="spc-dot" />
      </button>
    </div>
  );
}

function Line({
  role,
  text,
  photo,
  photoSrc,
  children,
}: {
  role: ChatLine["role"];
  text: string;
  photo?: boolean;
  photoSrc?: string;
  children?: React.ReactNode;
}) {
  if (role === "system") return <li className="spc-sys">{text}</li>;
  if (role === "visitor") {
    const caption = text === PHOTO_PLACEHOLDER ? "" : text;
    return (
      <li className="spc-m is-visitor">
        <span className="sr">Du:</span>
        {photo ? (
          photoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="spc-img" src={photoSrc} alt="Bilden du skickade" />
          ) : (
            <p className="spc-b spc-sent">
              <CameraIcon />
              Bild skickad
            </p>
          )
        ) : null}
        {!photo || caption ? <p className="spc-b">{photo ? caption : text}</p> : null}
      </li>
    );
  }
  return (
    <>
      <li className={`spc-m is-${role}`}>
        <Avatar role={role === "ai" ? "ai" : "team"} />
        <span className="spc-c">
          <span className="spc-who">{role === "ai" ? ASSISTANT_NAME : TEAM_NAME}</span>
          <p className="spc-b">{text}</p>
        </span>
      </li>
      {children ? <li style={{ display: "grid" }}>{children}</li> : null}
    </>
  );
}
