import "server-only";

import {
  getSupabaseAdminClient,
  withSupabaseTimeout,
} from "@/lib/supabase/server";
import type { ChatLine, ChatRole, ChatStatus } from "@/lib/chat/core";
import { removeChatPhotos } from "@/lib/chat/photoStore";

export type ChatRow = {
  id: string;
  visitor_id: string;
  created_at: string;
  updated_at: string;
  status: ChatStatus;
  handoff_at: string | null;
  handoff_reason: string | null;
  summary: string | null;
  page: string | null;
  locale: string | null;
  last_visitor_at: string | null;
  admin_seen_at: string | null;
  pushed_at: string | null;
  repush_at: string | null;
  team_typing_until: string | null;
  booking_suggested_at: string | null;
};

export type VisitorRow = {
  id: string;
  created_at: string;
  last_seen_at: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  car: string | null;
};

type MessageRow = {
  id: number;
  chat_id: string;
  created_at: string;
  role: ChatRole;
  text: string;
  meta: Record<string, unknown> | null;
};

function db() {
  return getSupabaseAdminClient();
}

async function must<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await withSupabaseTimeout(query);
  if (error) throw new Error(error.message);
  return data;
}

export function toLine(row: MessageRow): ChatLine {
  const book = row.meta && typeof row.meta.book === "string" ? row.meta.book : null;
  const line: ChatLine = { id: row.id, role: row.role, text: row.text, at: row.created_at, book };
  if (row.meta && typeof row.meta.photo === "string") line.photo = true;
  if (row.meta && row.meta.suggest_photo === true) line.suggestPhoto = true;
  return line;
}

export async function touchVisitor(input: {
  id: string;
  ipHash: string | null;
  locale: string;
}): Promise<void> {
  await must(
    db()
      .from("chat_visitors")
      .upsert(
        {
          id: input.id,
          last_seen_at: new Date().toISOString(),
          ip_hash: input.ipHash,
          locale: input.locale,
        },
        { onConflict: "id" }
      )
  );
}

export async function getVisitor(id: string): Promise<VisitorRow | null> {
  return must(
    db()
      .from("chat_visitors")
      .select("id, created_at, last_seen_at, name, email, phone, car")
      .eq("id", id)
      .maybeSingle<VisitorRow>()
  );
}

/** Saves only the fields given; an empty value never wipes a stored one. */
export async function saveVisitorContact(
  id: string,
  fields: { name?: string; email?: string; phone?: string; car?: string }
): Promise<void> {
  const patch: Record<string, string> = {};
  const limits = { name: 120, email: 200, phone: 40, car: 120 } as const;
  for (const key of Object.keys(limits) as Array<keyof typeof limits>) {
    const value = fields[key]?.trim();
    if (value) patch[key] = value.slice(0, limits[key]);
  }
  if (Object.keys(patch).length === 0) return;
  await must(db().from("chat_visitors").update(patch).eq("id", id));
}

export async function getChat(id: string): Promise<ChatRow | null> {
  return must(db().from("chats").select("*").eq("id", id).maybeSingle<ChatRow>());
}

export async function createChat(input: {
  id: string;
  visitorId: string;
  page: string | null;
  locale: string;
}): Promise<ChatRow> {
  const rows = await must(
    db()
      .from("chats")
      .insert({
        id: input.id,
        visitor_id: input.visitorId,
        page: input.page,
        locale: input.locale,
      })
      .select("*")
      .returns<ChatRow[]>()
  );
  return (rows ?? [])[0]!;
}

export async function listLines(
  chatId: string,
  options: { after?: number; limit?: number } = {}
): Promise<ChatLine[]> {
  let query = db()
    .from("chat_messages")
    .select("id, chat_id, created_at, role, text, meta")
    .eq("chat_id", chatId)
    .order("id", { ascending: true })
    .limit(options.limit ?? 200);
  if (options.after) query = query.gt("id", options.after);
  const rows = await must(query.returns<MessageRow[]>());
  return (rows ?? []).map(toLine);
}

export async function countLines(chatId: string): Promise<number> {
  const { count, error } = await withSupabaseTimeout(
    db().from("chat_messages").select("id", { count: "exact", head: true }).eq("chat_id", chatId)
  );
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function addLine(
  chatId: string,
  role: ChatRole,
  text: string,
  meta: Record<string, unknown> = {}
): Promise<ChatLine> {
  const clean = text.trim().slice(0, 8000);
  const rows = await must(
    db()
      .from("chat_messages")
      .insert({ chat_id: chatId, role, text: clean || "…", meta })
      .select("id, chat_id, created_at, role, text, meta")
      .returns<MessageRow[]>()
  );
  const now = new Date().toISOString();
  const patch: Record<string, string | null> = { updated_at: now };
  if (role === "visitor") patch.last_visitor_at = now;
  if (role === "team") {
    patch.admin_seen_at = now;
    patch.team_typing_until = null;
  }
  await must(db().from("chats").update(patch).eq("id", chatId));
  return toLine((rows ?? [])[0]!);
}

/**
 * ai → waiting in one conditional update, so two requests can never both
 * announce a handover. Returns true when this call made the change.
 */
export async function claimHandover(
  chatId: string,
  reason: string,
  summary: string | null
): Promise<boolean> {
  const rows = await must(
    db()
      .from("chats")
      .update({
        status: "waiting",
        handoff_at: new Date().toISOString(),
        handoff_reason: reason.slice(0, 200),
        summary: summary ? summary.slice(0, 600) : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", chatId)
      .eq("status", "ai")
      .select("id")
      .returns<Array<{ id: string }>>()
  );
  return (rows ?? []).length > 0;
}

export async function updateChat(chatId: string, patch: Partial<ChatRow>): Promise<void> {
  await must(db().from("chats").update(patch).eq("id", chatId));
}

/** Sets pushed_at only if it is still empty (one first push per chat). */
export async function claimFirstPush(chatId: string): Promise<boolean> {
  const rows = await must(
    db()
      .from("chats")
      .update({ pushed_at: new Date().toISOString() })
      .eq("id", chatId)
      .is("pushed_at", null)
      .select("id")
      .returns<Array<{ id: string }>>()
  );
  return (rows ?? []).length > 0;
}

// ── Admin reads ─────────────────────────────────────────────────────────────

export type ChatListItem = ChatRow & {
  visitor: Pick<VisitorRow, "name" | "email" | "phone" | "car"> | null;
  last: { role: ChatRole; text: string; at: string } | null;
  unread: boolean;
};

export type ChatFilter = "open" | "waiting" | "ai" | "closed" | "all";

export async function listChats(filter: ChatFilter, limit = 60): Promise<ChatListItem[]> {
  let query = db()
    .from("chats")
    .select("*, visitor:chat_visitors(name, email, phone, car)")
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (filter === "open") query = query.in("status", ["waiting", "human"]);
  else if (filter === "waiting") query = query.eq("status", "waiting");
  else if (filter === "ai") query = query.eq("status", "ai");
  else if (filter === "closed") query = query.eq("status", "closed");

  const chats = (await must(query.returns<Array<ChatRow & { visitor: ChatListItem["visitor"] }>>())) ?? [];
  if (chats.length === 0) return [];

  // Last line per chat: one query over recent messages of the listed chats.
  const recent = await must(
    db()
      .from("chat_messages")
      .select("id, chat_id, created_at, role, text, meta")
      .in("chat_id", chats.map((chat) => chat.id))
      .order("id", { ascending: false })
      .limit(Math.min(1000, chats.length * 6))
      .returns<MessageRow[]>()
  );
  const lastByChat = new Map<string, MessageRow>();
  for (const row of recent ?? []) {
    if (!lastByChat.has(row.chat_id)) lastByChat.set(row.chat_id, row);
  }

  return chats.map((chat) => {
    const last = lastByChat.get(chat.id);
    return {
      ...chat,
      last: last ? { role: last.role, text: last.text, at: last.created_at } : null,
      unread: isUnread(chat),
    };
  });
}

export function isUnread(chat: Pick<ChatRow, "status" | "last_visitor_at" | "admin_seen_at">): boolean {
  if (chat.status !== "waiting" && chat.status !== "human") return false;
  if (!chat.last_visitor_at) return chat.status === "waiting";
  return !chat.admin_seen_at || chat.admin_seen_at < chat.last_visitor_at;
}

/** Numbers for the sidebar badge and the Home "Needs you" list. */
export async function chatCounts(): Promise<{ waiting: number; unread: number; attention: number; latestVisitorAt: string | null }> {
  const rows = await must(
    db()
      .from("chats")
      .select("status, last_visitor_at, admin_seen_at")
      .in("status", ["waiting", "human"])
      .limit(200)
      .returns<Array<Pick<ChatRow, "status" | "last_visitor_at" | "admin_seen_at">>>()
  );
  let waiting = 0;
  let unread = 0;
  let attention = 0;
  let latest: string | null = null;
  for (const row of rows ?? []) {
    if (row.status === "waiting") waiting += 1;
    if (isUnread(row)) unread += 1;
    if (row.status === "waiting" || isUnread(row)) attention += 1;
    if (row.last_visitor_at && (!latest || row.last_visitor_at > latest)) latest = row.last_visitor_at;
  }
  return { waiting, unread, attention, latestVisitorAt: latest };
}

export async function deleteChat(chatId: string): Promise<void> {
  // Photos first: if storage fails the chat stays, so the owner can try again
  // and no photo is left behind without a chat.
  await removeChatPhotos([chatId]);
  await must(db().from("chats").delete().eq("id", chatId));
}

const PRUNE_BATCH = 100;
const PRUNE_ROUNDS = 5;

/**
 * Retention: chats idle for 12 months (photos included) and rate-limit rows
 * older than 2 days. Photos are deleted before the rows that point at them;
 * a night handles up to 500 old chats and the rest wait for the next night.
 */
export async function pruneOldChats(): Promise<void> {
  const yearAgo = new Date(Date.now() - 365 * 86_400_000).toISOString();
  const twoDays = new Date(Date.now() - 2 * 86_400_000).toISOString();

  for (let round = 0; round < PRUNE_ROUNDS; round += 1) {
    const stale = await must(
      db().from("chats").select("id").lt("updated_at", yearAgo).limit(PRUNE_BATCH).returns<Array<{ id: string }>>()
    );
    const ids = (stale ?? []).map((row) => row.id);
    if (ids.length === 0) break;
    await removeChatPhotos(ids);
    await must(db().from("chats").delete().in("id", ids));
  }

  // Deleting a visitor deletes their chats too, so clear those photos first.
  for (let round = 0; round < PRUNE_ROUNDS; round += 1) {
    const visitors = await must(
      db().from("chat_visitors").select("id").lt("last_seen_at", yearAgo).limit(PRUNE_BATCH).returns<Array<{ id: string }>>()
    );
    const visitorIds = (visitors ?? []).map((row) => row.id);
    if (visitorIds.length === 0) break;
    const theirChats = await must(
      db().from("chats").select("id").in("visitor_id", visitorIds).limit(1000).returns<Array<{ id: string }>>()
    );
    await removeChatPhotos((theirChats ?? []).map((row) => row.id));
    await must(db().from("chat_visitors").delete().in("id", visitorIds));
  }

  await must(db().from("chat_hits").delete().lt("created_at", twoDays));
  await must(
    db().from("chat_spend").delete().lt("created_at", new Date(Date.now() - 400 * 86_400_000).toISOString())
  );
}
