"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  BotIcon,
  CalendarPlusIcon,
  HandIcon,
  MailIcon,
  PhoneIcon,
  SendIcon,
  Trash2Icon,
  XCircleIcon,
} from "lucide-react";
import { ASSISTANT_NAME, TEAM_NAME, type ChatLine, type ChatStatus } from "@/lib/chat/core";
import { getProduct, isProductId } from "@/lib/products";
import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/utils";

type Visitor = { name: string | null; phone: string | null; email: string | null; car: string | null } | null;

/** One-tap answers in Swedish; Teo can edit before sending. */
const CANNED = [
  `Hej! ${TEAM_NAME} här. Hur kan jag hjälpa dig?`,
  "Vilket nummer kan jag ringa dig på?",
  "Vilken bil gäller det (märke, modell och år)?",
  "Du kan boka en tid direkt här: https://stralkastarpolering.se/#booking",
  "Vi kommer hem till dig eller till jobbet i Stockholm. Det tar ungefär 1–1,5 timme.",
];

const STATUS_LABEL: Record<ChatStatus, string> = {
  ai: `${ASSISTANT_NAME} (AI) is answering`,
  waiting: "Waiting for you",
  human: "You are answering",
  closed: "Closed",
};

function time(at: string) {
  return new Date(at).toLocaleString("sv-SE", {
    timeZone: "Europe/Stockholm",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ChatThread({
  chatId,
  initialStatus,
  initialLines,
  initialVisitor,
  aiReady,
  page,
  handoffReason,
  summary,
}: {
  chatId: string;
  initialStatus: ChatStatus;
  initialLines: ChatLine[];
  initialVisitor: Visitor;
  aiReady: boolean;
  page: string | null;
  handoffReason: string | null;
  summary: string | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [lines, setLines] = useState(initialLines);
  const [visitor, setVisitor] = useState(initialVisitor);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const linesRef = useRef(lines);
  const listRef = useRef<HTMLDivElement | null>(null);
  const lastTyping = useRef(0);
  const lastActivity = useRef(0);

  useEffect(() => {
    linesRef.current = lines;
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [lines]);

  // Live while the tab is visible: every 3 s, slowing to 15 s once the chat
  // has been quiet for 5 minutes.
  useEffect(() => {
    lastActivity.current = Date.now();
    let stopped = false;
    let timer: number | undefined;
    const tick = async () => {
      if (document.visibilityState === "visible") {
        const after = linesRef.current.reduce((max, line) => Math.max(max, line.id), 0);
        try {
          const res = await fetch(`/api/admin/chats/${chatId}?after=${after}`, { cache: "no-store" });
          if (res.status === 404) {
            router.replace("/chats");
            return;
          }
          if (res.ok) {
            const data = (await res.json()) as { status: ChatStatus; lines: ChatLine[]; visitor: Visitor };
            setStatus(data.status);
            setVisitor(data.visitor);
            if (data.lines.length) {
              lastActivity.current = Date.now();
              setLines((prev) => {
                const known = new Set(prev.map((line) => line.id));
                return [...prev, ...data.lines.filter((line) => !known.has(line.id))];
              });
            }
          }
        } catch {
          // Offline for a moment.
        }
      }
      if (!stopped) timer = window.setTimeout(tick, Date.now() - lastActivity.current < 300_000 ? 3000 : 15000);
    };
    timer = window.setTimeout(tick, 3000);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [chatId, router]);

  const act = useCallback(
    async (body: Record<string, unknown>) => {
      const res = await fetch(`/api/admin/chats/${chatId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(res.status === 404 ? "This chat no longer exists." : "Could not save. Try again.");
      return (await res.json()) as { status: ChatStatus | "deleted" };
    },
    [chatId]
  );

  const refreshNow = useCallback(async () => {
    const after = linesRef.current.reduce((max, line) => Math.max(max, line.id), 0);
    const res = await fetch(`/api/admin/chats/${chatId}?after=${after}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { status: ChatStatus; lines: ChatLine[]; visitor: Visitor };
    setStatus(data.status);
    setLines((prev) => {
      const known = new Set(prev.map((line) => line.id));
      return [...prev, ...data.lines.filter((line) => !known.has(line.id))];
    });
  }, [chatId]);

  const run = async (action: string, extra: Record<string, unknown> = {}) => {
    if (busy) return;
    lastActivity.current = Date.now();
    setBusy(true);
    try {
      const result = await act({ action, ...extra });
      if (result.status === "deleted") {
        toast.success("Chat deleted");
        router.replace("/chats");
        router.refresh();
        return;
      }
      setStatus(result.status);
      await refreshNow();
      router.refresh();
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    const ok = await run("reply", { text: body });
    if (ok) setText("");
  };

  const onType = (value: string) => {
    setText(value);
    const now = Date.now();
    if (value && now - lastTyping.current > 4000) {
      lastTyping.current = now;
      void act({ action: "typing" }).catch(() => undefined);
    }
  };

  // Only the chat id goes in the URL; the booking page looks the visitor up.
  const bookingHref = `/bookings/new?chat=${encodeURIComponent(chatId)}`;

  return (
    <div className="flex h-[calc(100dvh-11rem)] min-h-[28rem] flex-col rounded-xl border border-border bg-card lg:h-[calc(100dvh-7rem)]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-4">
        <div className="min-w-0">
          <p className="truncate font-semibold">{visitor?.name || "Website visitor"}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            <span
              className={cn(
                "mr-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium",
                status === "waiting" && "bg-amber-500/15 text-amber-300",
                status === "human" && "bg-emerald-500/15 text-emerald-300",
                status === "ai" && "bg-sky-500/15 text-sky-300",
                status === "closed" && "bg-zinc-500/15 text-zinc-400"
              )}
            >
              {STATUS_LABEL[status]}
            </span>
            {page ? <>on {page}</> : null}
          </p>
          {summary || handoffReason ? (
            <p className="mt-1.5 text-xs text-muted-foreground">
              {handoffReason ? <span className="font-medium text-foreground">Handed over: {handoffReason}. </span> : null}
              {summary}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {status !== "human" && status !== "closed" ? (
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => run("take")}>
              <HandIcon className="size-4" /> Take over
            </Button>
          ) : null}
          {aiReady && status !== "ai" ? (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => run("release")}>
              <BotIcon className="size-4" /> Hand back to AI
            </Button>
          ) : null}
          {status !== "closed" ? (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => run("close")}>
              <XCircleIcon className="size-4" /> Close
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            className="text-destructive"
            onClick={() => {
              if (window.confirm("Delete this chat and all its messages? This cannot be undone.")) void run("delete");
            }}
            aria-label="Delete chat"
          >
            <Trash2Icon className="size-4" />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5 text-sm">
        {visitor?.phone ? (
          <a href={`tel:${visitor.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
            <PhoneIcon className="size-3.5" /> Call {visitor.phone}
          </a>
        ) : (
          <span className="text-xs text-muted-foreground">No phone number yet. Ask for one to call back.</span>
        )}
        {visitor?.email ? (
          <a href={`mailto:${visitor.email}`} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs">
            <MailIcon className="size-3.5" /> {visitor.email}
          </a>
        ) : null}
        {visitor?.car ? <span className="rounded-md border border-border px-3 py-1.5 text-xs">{visitor.car}</span> : null}
        <Link href={bookingHref} className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-secondary">
          <CalendarPlusIcon className="size-3.5" /> New booking
        </Link>
      </div>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {lines.length === 0 ? <p className="text-center text-sm text-muted-foreground">No messages yet.</p> : null}
        {lines.map((line) => (
          <Line key={line.id} line={line} />
        ))}
      </div>

      {status === "closed" ? (
        <p className="border-t border-border p-3 text-center text-xs text-muted-foreground">
          Closed. Sending a message reopens the chat if the visitor still has the page open.
        </p>
      ) : null}
      <div className="border-t border-border p-3">
        <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
          {CANNED.map((reply) => (
            <button
              key={reply}
              type="button"
              onClick={() => setText(reply)}
              className="shrink-0 rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground"
            >
              {reply.length > 38 ? `${reply.slice(0, 36)}…` : reply}
            </button>
          ))}
        </div>
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <label htmlFor="chat-reply" className="sr-only">
            Reply
          </label>
          <textarea
            id="chat-reply"
            rows={2}
            value={text}
            onChange={(event) => onType(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
            placeholder="Reply in Swedish. The visitor sees it in the chat window."
            className="min-h-11 flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-base md:text-sm"
          />
          <Button type="submit" disabled={busy || !text.trim()} aria-label="Send">
            <SendIcon className="size-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}

/** A visitor photo, loaded through the admin-only route (the bucket is private). */
function PhotoView({ messageId }: { messageId: number }) {
  const [failed, setFailed] = useState(false);
  const src = `/api/chat/photo/${messageId}`;
  if (failed) {
    return <span className="mb-1 block text-xs text-muted-foreground">Photo not available (deleted or expired).</span>;
  }
  return (
    <a href={src} target="_blank" rel="noopener noreferrer" className="mb-1 block">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt="Photo from the visitor"
        loading="lazy"
        onError={() => setFailed(true)}
        className="max-h-72 w-full max-w-xs rounded-lg border border-border object-cover"
      />
    </a>
  );
}

function Line({ line }: { line: ChatLine }) {
  if (line.role === "system") {
    return <p className="text-center text-[11px] text-muted-foreground">{line.text} · {time(line.at)}</p>;
  }
  const mine = line.role === "team" || line.role === "ai";
  const book = line.book && isProductId(line.book) ? getProduct(line.book) : null;
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap break-words",
          line.role === "visitor" && "rounded-bl-md bg-secondary",
          line.role === "ai" && "rounded-br-md bg-sky-500/10 text-sky-50",
          line.role === "team" && "rounded-br-md bg-primary/15"
        )}
      >
        <span className="mb-0.5 block text-[10px] font-medium text-muted-foreground">
          {line.role === "visitor" ? "Visitor" : line.role === "ai" ? `${ASSISTANT_NAME} (AI)` : TEAM_NAME} · {time(line.at)}
        </span>
        {line.photo ? <PhotoView messageId={line.id} /> : null}
        {line.photo && line.text === "[Photo]" ? null : line.text}
        {book ? <span className="mt-1 block text-[11px] text-primary">Booking button: {book.nameSv} {book.priceLabel}</span> : null}
      </div>
    </div>
  );
}
