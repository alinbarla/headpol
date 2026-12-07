import Link from "next/link";
import { ArrowLeftIcon, MessageCircleIcon } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { adminThread } from "@/lib/chat/admin";
import { isChatId } from "@/lib/chat/core";
import { isAiConfigured, getChatSettings } from "@/lib/chat/settings";
import { listChats, type ChatFilter, type ChatListItem } from "@/lib/chat/store";
import { AdminShell } from "@/components/admin/AdminShell";
import { AutoRefresh } from "@/components/admin/chat/AutoRefresh";
import { ChatThread } from "@/components/admin/chat/ChatThread";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const FILTERS: Array<{ id: ChatFilter; label: string }> = [
  { id: "open", label: "Needs you" },
  { id: "ai", label: "With AI" },
  { id: "closed", label: "Closed" },
  { id: "all", label: "All" },
];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function ago(at: string | null | undefined): string {
  if (!at) return "";
  const minutes = Math.round((Date.now() - new Date(at).getTime()) / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  return `${Math.round(hours / 24)} d`;
}

export default async function ChatsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const filterParam = one(params.filter);
  const filter: ChatFilter = FILTERS.some((f) => f.id === filterParam) ? (filterParam as ChatFilter) : "open";
  const idParam = one(params.id);
  const selectedId = isChatId(idParam) ? idParam : null;

  let chats: ChatListItem[] = [];
  let loadError: string | null = null;
  try {
    chats = await listChats(filter);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load chats";
  }
  const thread = selectedId ? await adminThread(selectedId).catch(() => null) : null;
  const settings = await getChatSettings();
  const aiOn = settings.aiEnabled && isAiConfigured();

  const qs = (next: { filter?: ChatFilter; id?: string | null }) => {
    const p = new URLSearchParams();
    const f = next.filter ?? filter;
    if (f !== "open") p.set("filter", f);
    const id = next.id === undefined ? selectedId : next.id;
    if (id) p.set("id", id);
    const s = p.toString();
    return `/chats${s ? `?${s}` : ""}`;
  };

  return (
    <AdminShell>
      <AutoRefresh seconds={30} />
      <div className={cn("flex flex-wrap items-end justify-between gap-3", thread && "max-lg:hidden")}>
        <div>
          <h1 className="text-2xl font-bold">Chats</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {settings.enabled
              ? aiOn
                ? "The AI answers first and hands a chat to you when the visitor asks for you or needs something it can't answer."
                : "The AI is off, so every chat comes straight to you."
              : "The website chat is switched off (Settings → Website chat)."}
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <section className={cn("min-w-0", thread && "max-lg:hidden")} aria-label="Chat list">
          <div className="mb-3 flex gap-1 overflow-x-auto">
            {FILTERS.map((f) => (
              <Link
                key={f.id}
                href={qs({ filter: f.id, id: null })}
                aria-current={f.id === filter ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1.5 text-xs",
                  f.id === filter ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"
                )}
              >
                {f.label}
              </Link>
            ))}
          </div>

          {loadError ? <p className="text-sm text-destructive">{loadError}</p> : null}
          {!loadError && chats.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              <MessageCircleIcon className="mx-auto mb-2 size-6" />
              {filter === "open" ? "Nobody is waiting for you." : "No chats here yet."}
            </div>
          ) : null}

          <ul className="space-y-1.5">
            {chats.map((chat) => {
              const who = chat.visitor?.name || chat.visitor?.phone || chat.visitor?.email || "Website visitor";
              const active = chat.id === selectedId;
              return (
                <li key={chat.id}>
                  <Link
                    href={qs({ id: chat.id })}
                    className={cn(
                      "block rounded-lg border px-3 py-2.5 transition-colors",
                      active ? "border-primary/60 bg-primary/10" : "border-border hover:bg-secondary/60"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      {chat.unread ? <span className="size-2 shrink-0 rounded-full bg-amber-400" aria-label="Unread" /> : null}
                      <span className={cn("flex-1 truncate text-sm", chat.unread && "font-semibold")}>{who}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{ago(chat.last?.at ?? chat.updated_at)}</span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {chat.status === "waiting" ? <span className="text-amber-300">Waiting · </span> : null}
                      {chat.status === "ai" ? <span className="text-sky-300">AI · </span> : null}
                      {chat.booking_suggested_at ? <span className="text-primary">Booking offered · </span> : null}
                      {chat.last?.text ?? chat.summary ?? ""}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="min-w-0" aria-label="Conversation">
          {thread ? (
            <>
              <Link href={qs({ id: null })} className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground lg:hidden">
                <ArrowLeftIcon className="size-4" /> All chats
              </Link>
              <ChatThread
                key={thread.chat.id}
                chatId={thread.chat.id}
                initialStatus={thread.chat.status}
                initialLines={thread.lines}
                initialVisitor={
                  thread.visitor
                    ? { name: thread.visitor.name, phone: thread.visitor.phone, email: thread.visitor.email, car: thread.visitor.car }
                    : null
                }
                aiReady={thread.aiReady}
                page={thread.chat.page}
                handoffReason={thread.chat.handoff_reason}
                summary={thread.chat.summary}
              />
            </>
          ) : selectedId ? (
            <p className="text-sm text-muted-foreground">This chat no longer exists.</p>
          ) : (
            <div className="hidden h-64 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground lg:flex">
              Pick a chat to read and answer it.
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
