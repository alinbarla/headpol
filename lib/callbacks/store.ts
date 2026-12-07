import "server-only";

import {
  getSupabaseAdminClient,
  withSupabaseTimeout,
} from "@/lib/supabase/server";
import { OPEN_STATUSES, type CallbackStatus, type CallbackWhen } from "@/lib/callbacks/shared";

export type CallbackSource = "site" | "chat" | "business";

/**
 * One request (table callback_requests, service role only): a "Ring mig upp"
 * from the site or the chat, or a business quote request from /foretag.
 * The business fields are optional: rows read with BASE_COLUMNS (before
 * migration 202612080102 is applied) don't carry them.
 */
export type CallbackRow = {
  id: string;
  created_at: string;
  name: string | null;
  phone: string;
  preferred_time: string | null;
  topic: string | null;
  page: string | null;
  source: CallbackSource;
  status: CallbackStatus;
  note: string | null;
  handled_at: string | null;
  company?: string | null;
  email?: string | null;
  fleet_size?: number | null;
  message?: string | null;
};

/** The columns every row has had since 202612080001_sales_tools.sql. */
const BASE_COLUMNS = "id, created_at, name, phone, preferred_time, topic, page, source, status, note, handled_at";
/** Plus the business fields from 202612080102_business_leads.sql. */
const COLUMNS = `${BASE_COLUMNS}, company, email, fleet_size, message`;

/** Postgres "undefined_column": the business migration isn't applied yet. */
function isMissingColumn(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /column .* does not exist/i.test(message) || message.includes("42703");
}

/** Per IP per hour (plan: 5). */
export const CALLBACK_IP_HOURLY_MAX = 5;
/** Owner emails per hour across all visitors. */
export const CALLBACK_MAIL_HOURLY_MAX = 10;
/**
 * Pushes per hour across all visitors. Past it, one summary push goes out
 * (when the count first crosses the cap) and then nothing until the hour
 * calms down, so a flood can't ring Teo's phone without end.
 */
export const CALLBACK_PUSH_HOURLY_MAX = 15;

function db() {
  return getSupabaseAdminClient();
}

async function must<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await withSupabaseTimeout(query);
  if (error) throw new Error(error.message);
  return data;
}

async function count(query: PromiseLike<{ count: number | null; error: { message: string } | null }>): Promise<number> {
  const { count: n, error } = await withSupabaseTimeout(query);
  if (error) throw new Error(error.message);
  return n ?? 0;
}

function hourAgo(): string {
  return new Date(Date.now() - 3_600_000).toISOString();
}

/** Requests from this IP hash in the last hour. */
export async function countRecentByIp(ipHash: string): Promise<number> {
  return count(
    db()
      .from("callback_requests")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gt("created_at", hourAgo())
  );
}

/** Requests from everyone in the last hour (caps the owner email). */
export async function countRecentAll(): Promise<number> {
  return count(
    db().from("callback_requests").select("id", { count: "exact", head: true }).gt("created_at", hourAgo())
  );
}

/** A request for the same number still waiting from the last 30 minutes (a double tap). */
export async function findRecentOpenByPhone(phone: string): Promise<string | null> {
  const rows = await must(
    db()
      .from("callback_requests")
      .select("id")
      .eq("phone", phone)
      .eq("status", "new")
      .gt("created_at", new Date(Date.now() - 30 * 60_000).toISOString())
      .limit(1)
      .returns<Array<{ id: string }>>()
  );
  return rows?.[0]?.id ?? null;
}

export async function createCallback(input: {
  name: string | null;
  phone: string;
  when: CallbackWhen;
  topic: string | null;
  page: string | null;
  source: "site" | "chat";
  ipHash: string;
}): Promise<CallbackRow> {
  const rows = await must(
    db()
      .from("callback_requests")
      .insert({
        name: input.name,
        phone: input.phone,
        preferred_time: input.when,
        topic: input.topic,
        page: input.page,
        source: input.source,
        ip_hash: input.ipHash,
      })
      .select(BASE_COLUMNS)
      .returns<CallbackRow[]>()
  );
  const row = rows?.[0];
  if (!row) throw new Error("callback insert returned no row");
  return row;
}

/** A business quote request from /foretag (source 'business'). Needs migration 202612080102. */
export async function createBusinessRequest(input: {
  company: string;
  name: string;
  phone: string;
  email: string;
  fleetSize: number;
  message: string | null;
  page: string | null;
  ipHash: string;
}): Promise<CallbackRow> {
  const rows = await must(
    db()
      .from("callback_requests")
      .insert({
        company: input.company,
        name: input.name,
        phone: input.phone,
        email: input.email,
        fleet_size: input.fleetSize,
        message: input.message,
        page: input.page,
        source: "business",
        ip_hash: input.ipHash,
      })
      .select(COLUMNS)
      .returns<CallbackRow[]>()
  );
  const row = rows?.[0];
  if (!row) throw new Error("business request insert returned no row");
  return row;
}

/** A business request from the same phone still waiting from the last 30 minutes (a double tap). */
export async function findRecentOpenBusinessByPhone(phone: string): Promise<string | null> {
  const rows = await must(
    db()
      .from("callback_requests")
      .select("id")
      .eq("phone", phone)
      .eq("source", "business")
      .eq("status", "new")
      .gt("created_at", new Date(Date.now() - 30 * 60_000).toISOString())
      .limit(1)
      .returns<Array<{ id: string }>>()
  );
  return rows?.[0]?.id ?? null;
}

export async function getCallback(id: string): Promise<CallbackRow | null> {
  try {
    return await must(db().from("callback_requests").select(COLUMNS).eq("id", id).maybeSingle<CallbackRow>());
  } catch (error) {
    if (!isMissingColumn(error)) throw error;
    return must(db().from("callback_requests").select(BASE_COLUMNS).eq("id", id).maybeSingle<CallbackRow>());
  }
}

/** For admin "New booking?callback=<id>": the caller's name and phone. */
export async function callbackBookingPrefill(id: string | undefined): Promise<{ name?: string; phone?: string }> {
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return {};
  try {
    const row = await getCallback(id);
    return row ? { name: row.name ?? undefined, phone: row.phone } : {};
  } catch {
    return {};
  }
}

export type CallbackFilter = "open" | CallbackStatus | "business" | "all";

/** Open requests first (oldest waiting longest on top), then the rest newest first. */
export async function listCallbacks(filter: CallbackFilter, limit = 200): Promise<CallbackRow[]> {
  const load = (columns: string) => {
    let query = db().from("callback_requests").select(columns).order("created_at", { ascending: false }).limit(limit);
    if (filter === "open") query = query.in("status", [...OPEN_STATUSES]);
    else if (filter === "business") query = query.eq("source", "business");
    else if (filter !== "all") query = query.eq("status", filter);
    return must(query.returns<CallbackRow[]>());
  };
  let rows: CallbackRow[];
  try {
    rows = (await load(COLUMNS)) ?? [];
  } catch (error) {
    // Deployed before migration 202612080102: list without the business fields.
    if (!isMissingColumn(error)) throw error;
    rows = filter === "business" ? [] : ((await load(BASE_COLUMNS)) ?? []);
  }
  const isOpen = (row: CallbackRow) => OPEN_STATUSES.includes(row.status);
  return [...rows].sort((a, b) => {
    const openA = isOpen(a);
    const openB = isOpen(b);
    if (openA !== openB) return openA ? -1 : 1;
    if (openA) {
      // New before No answer, then oldest first: the one waiting longest is called first.
      if (a.status !== b.status) return a.status === "new" ? -1 : 1;
      return a.created_at.localeCompare(b.created_at);
    }
    return b.created_at.localeCompare(a.created_at);
  });
}

/** Sidebar badge: requests nobody has acted on yet. */
export async function countNewCallbacks(): Promise<number> {
  return count(db().from("callback_requests").select("id", { count: "exact", head: true }).eq("status", "new"));
}

export async function setCallbackStatus(id: string, status: CallbackStatus): Promise<boolean> {
  const rows = await must(
    db()
      .from("callback_requests")
      .update({ status, handled_at: status === "new" ? null : new Date().toISOString() })
      .eq("id", id)
      .select("id")
      .returns<Array<{ id: string }>>()
  );
  return (rows ?? []).length > 0;
}

export async function setCallbackNote(id: string, note: string | null): Promise<boolean> {
  const rows = await must(
    db()
      .from("callback_requests")
      .update({ note })
      .eq("id", id)
      .select("id")
      .returns<Array<{ id: string }>>()
  );
  return (rows ?? []).length > 0;
}

/** Retention: requests older than 12 months are deleted (nightly, cron/chat). */
export async function pruneOldCallbacks(): Promise<void> {
  const yearAgo = new Date(Date.now() - 365 * 86_400_000).toISOString();
  await must(db().from("callback_requests").delete().lt("created_at", yearAgo));
}
