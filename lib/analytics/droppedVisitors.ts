import "server-only";

import type { DroppedVisitor, UserEvent } from "@/lib/analytics/types";
import { getSupabaseAdminClient, withSupabaseTimeout } from "@/lib/supabase/server";

export type { DroppedVisitor };

type FormContact = {
  sessionId: string;
  visitorId: string | null;
  page: string | null;
  lastSeenAt: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  postalCode: string;
};

const FIELD_ALIASES: Record<string, keyof Pick<FormContact, "name" | "email" | "phone" | "address" | "postalCode">> =
  {
    name: "name",
    email: "email",
    phone: "phone",
    tel: "phone",
    address: "address",
    "postal-code": "postalCode",
    postalcode: "postalCode",
    postal_code: "postalCode",
  };

const PAGE_SIZE = 1000;
const QUERY_MS = 8000;
/** Per-query budget for the ingest-time sync. after() keeps the events request
 *  open until the sync settles, so the whole sync must stay well inside the
 *  route's 15 s maxDuration. */
const INGEST_QUERY_MS = 2500;

function contactField(field: string) {
  const key = field.trim().toLowerCase();
  return Object.hasOwn(FIELD_ALIASES, key) ? FIELD_ALIASES[key] : undefined;
}

/**
 * True when a batch carries a typed value in a contact field. Every page with
 * the booking form also sends an empty snapshot of its fields on load; those
 * rows cannot change the mail list, so they must not start a sync.
 */
export function hasContactInput(events: UserEvent[]): boolean {
  return events.some(
    (event) =>
      event.type === "input" &&
      contactField(event.field) !== undefined &&
      event.value.trim() !== ""
  );
}

export function emailKey(value: string): string {
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "";
  return email;
}

export function phoneKey(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 8) return "";
  return digits.slice(-9);
}

function emptyContact(sessionId: string): FormContact {
  return {
    sessionId,
    visitorId: null,
    page: null,
    lastSeenAt: new Date(0).toISOString(),
    name: "",
    email: "",
    phone: "",
    address: "",
    postalCode: "",
  };
}

function applyField(contact: FormContact, field: string, value: string, ts: string) {
  const key = contactField(field);
  if (!key) return;
  const next = value.trim();
  if (!next) return;
  contact[key] = next;
  if (ts > contact.lastSeenAt) contact.lastSeenAt = ts;
}

async function loadFormContacts(
  sessionId?: string,
  timeoutMs = QUERY_MS
): Promise<FormContact[]> {
  const supabase = getSupabaseAdminClient();
  const bySession = new Map<string, FormContact>();

  for (let from = 0; ; from += PAGE_SIZE) {
    let query = supabase
      .from("analytics_events")
      .select("session_id, field, value, ts, page")
      .eq("type", "input")
      .order("ts", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (sessionId) {
      query = query.eq("session_id", sessionId);
    }

    const { data, error } = await withSupabaseTimeout(query, timeoutMs);
    if (error) throw new Error(error.message);

    const rows = (data ?? []) as Array<{
      session_id: string;
      field: string | null;
      value: string | null;
      ts: string;
      page: string | null;
    }>;

    for (const row of rows) {
      const contact = bySession.get(row.session_id) ?? emptyContact(row.session_id);
      contact.page = row.page ?? contact.page;
      if (row.field && row.value) applyField(contact, row.field, row.value, row.ts);
      bySession.set(row.session_id, contact);
    }

    if (rows.length < PAGE_SIZE) break;
  }

  // Only contacts with a usable email become leads, so only those need their
  // session row.
  const contacts = [...bySession.values()].filter((contact) => emailKey(contact.email));
  const sessionIds = contacts.map((contact) => contact.sessionId);
  if (sessionIds.length === 0) return [];

  for (let i = 0; i < sessionIds.length; i += 100) {
    const chunk = sessionIds.slice(i, i + 100);
    const { data: sessions } = await withSupabaseTimeout(
      supabase
        .from("analytics_sessions")
        .select("id, visitor_id, ended_at")
        .in("id", chunk),
      timeoutMs
    );

    for (const session of (sessions ?? []) as Array<{
      id: string;
      visitor_id: string;
      ended_at: string;
    }>) {
      const contact = bySession.get(session.id);
      if (!contact) continue;
      contact.visitorId = session.visitor_id;
      if (session.ended_at > contact.lastSeenAt) contact.lastSeenAt = session.ended_at;
    }
  }

  return contacts;
}

async function loadBookingKeys(
  timeoutMs = QUERY_MS
): Promise<{ emails: Set<string>; phones: Set<string> }> {
  const supabase = getSupabaseAdminClient();
  const emails = new Set<string>();
  const phones = new Set<string>();

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await withSupabaseTimeout(
      supabase
        .from("bookings")
        .select("customer_email, customer_phone")
        .range(from, from + PAGE_SIZE - 1),
      timeoutMs
    );
    if (error) throw new Error(error.message);

    const rows = (data ?? []) as Array<{
      customer_email: string | null;
      customer_phone: string | null;
    }>;

    for (const row of rows) {
      const email = emailKey(row.customer_email ?? "");
      if (email) emails.add(email);
      const phone = phoneKey(row.customer_phone ?? "");
      if (phone) phones.add(phone);
    }

    if (rows.length < PAGE_SIZE) break;
  }

  return { emails, phones };
}

function converted(contact: FormContact, keys: { emails: Set<string>; phones: Set<string> }) {
  const email = emailKey(contact.email);
  if (email && keys.emails.has(email)) return true;
  const phone = phoneKey(contact.phone);
  if (phone && keys.phones.has(phone)) return true;
  return false;
}

/**
 * Ingest-time sync for one session (or a full rebuild when sessionId is omitted).
 * Prefer the session-scoped path — a full scan of analytics_events can time out.
 * The session path reads only that session's inputs and its own mail-list
 * row; the admin mail list prunes every converted row itself on load.
 */
export async function syncDroppedVisitors(sessionId?: string): Promise<{
  added: number;
  removed: number;
}> {
  const timeoutMs = sessionId ? INGEST_QUERY_MS : QUERY_MS;
  const contacts = await loadFormContacts(sessionId, timeoutMs);
  if (sessionId && contacts.length === 0) return { added: 0, removed: 0 };

  const supabase = getSupabaseAdminClient();
  const currentQuery = supabase
    .from("dropped_visitors")
    .select("id, email_key, phone, dismissed_at");
  const [keys, { data: current, error: currentError }] = await Promise.all([
    loadBookingKeys(timeoutMs),
    withSupabaseTimeout(
      // One session yields one contact, so the session path reads just its row.
      sessionId ? currentQuery.eq("email_key", emailKey(contacts[0].email)) : currentQuery,
      timeoutMs
    ),
  ]);
  if (currentError) throw new Error(currentError.message);

  const leads = new Map<string, FormContact>();
  for (const contact of contacts) {
    if (converted(contact, keys)) continue;
    const key = emailKey(contact.email);
    const existing = leads.get(key);
    if (!existing || contact.lastSeenAt > existing.lastSeenAt) {
      leads.set(key, contact);
    }
  }

  const existingRows = (current ?? []) as Array<{
    id: string;
    email_key: string;
    phone: string | null;
    dismissed_at: string | null;
  }>;
  const dismissed = new Set(
    existingRows.filter((row) => row.dismissed_at).map((row) => row.email_key)
  );

  const rows = [...leads.entries()]
    .filter(([key]) => !dismissed.has(key))
    .map(([key, contact]) => ({
      email: contact.email.trim(),
      email_key: key,
      name: contact.name || null,
      phone: contact.phone || null,
      address: contact.address || null,
      postal_code: contact.postalCode || null,
      session_id: contact.sessionId,
      visitor_id: contact.visitorId,
      page: contact.page,
      last_seen_at: contact.lastSeenAt,
    }));

  let added = 0;
  if (rows.length > 0) {
    const { error } = await withSupabaseTimeout(
      supabase.from("dropped_visitors").upsert(rows, { onConflict: "email_key" }),
      timeoutMs
    );
    if (error) throw new Error(error.message);
    added = rows.length;
  }

  // On the session path existingRows holds only this session's own row, so a
  // lead is removed here once it has booked; the full rebuild prunes them all.
  const convertedIds = existingRows
    .filter((row) => {
      if (keys.emails.has(row.email_key)) return true;
      const phone = phoneKey(row.phone ?? "");
      return Boolean(phone && keys.phones.has(phone));
    })
    .map((row) => row.id);

  let removed = 0;
  if (convertedIds.length > 0) {
    const { error } = await withSupabaseTimeout(
      supabase.from("dropped_visitors").delete().in("id", convertedIds),
      timeoutMs
    );
    if (error) throw new Error(error.message);
    removed = convertedIds.length;
  }

  return { added, removed };
}

/** Leads are kept at most this long after the visitor was last seen, as the
 *  privacy policy says (integritetspolicy, "Hur länge vi sparar"). */
export const LEAD_RETENTION_DAYS = 365;

/** Daily cron: delete leads last seen more than LEAD_RETENTION_DAYS ago. */
export async function deleteExpiredDroppedVisitors(
  retentionDays = LEAD_RETENTION_DAYS
): Promise<number> {
  const cutoff = new Date(Date.now() - retentionDays * 86_400_000).toISOString();
  const supabase = getSupabaseAdminClient();
  const { data, error } = await withSupabaseTimeout(
    supabase.from("dropped_visitors").delete().lt("last_seen_at", cutoff).select("id"),
    QUERY_MS
  );
  if (error) throw new Error(error.message);
  return (data ?? []).length;
}

/** Drop mail-list rows that now match a booking — cheap enough for page load. */
export async function pruneConvertedDroppedVisitors(): Promise<number> {
  const keys = await loadBookingKeys();
  const supabase = getSupabaseAdminClient();

  const { data, error } = await withSupabaseTimeout(
    supabase.from("dropped_visitors").select("id, email_key, phone"),
    QUERY_MS
  );
  if (error) throw new Error(error.message);

  const ids = ((data ?? []) as Array<{
    id: string;
    email_key: string;
    phone: string | null;
  }>)
    .filter((row) => {
      if (keys.emails.has(row.email_key)) return true;
      const phone = phoneKey(row.phone ?? "");
      return Boolean(phone && keys.phones.has(phone));
    })
    .map((row) => row.id);

  if (ids.length === 0) return 0;

  const { error: deleteError } = await withSupabaseTimeout(
    supabase.from("dropped_visitors").delete().in("id", ids),
    QUERY_MS
  );
  if (deleteError) throw new Error(deleteError.message);
  return ids.length;
}

export async function removeConvertedDroppedVisitor(email?: string | null, phone?: string | null) {
  const supabase = getSupabaseAdminClient();
  const key = emailKey(email ?? "");
  const phoneDigits = phoneKey(phone ?? "");

  if (key) {
    await withSupabaseTimeout(
      supabase.from("dropped_visitors").delete().eq("email_key", key),
      QUERY_MS
    );
  }

  if (phoneDigits) {
    const { data } = await withSupabaseTimeout(
      supabase.from("dropped_visitors").select("id, phone"),
      QUERY_MS
    );
    const ids = ((data ?? []) as Array<{ id: string; phone: string | null }>)
      .filter((row) => phoneKey(row.phone ?? "") === phoneDigits)
      .map((row) => row.id);
    if (ids.length > 0) {
      await withSupabaseTimeout(
        supabase.from("dropped_visitors").delete().in("id", ids),
        QUERY_MS
      );
    }
  }
}

export async function listDroppedVisitors(): Promise<DroppedVisitor[]> {
  // Ingest already upserts per session on form input. A full event-table resync
  // on every admin page load times out once analytics_events grows, which blanked
  // the mail list. Only prune converted leads here, then read the table.
  try {
    await pruneConvertedDroppedVisitors();
  } catch (error) {
    console.error("[mail-list] prune converted failed", error);
  }

  const supabase = getSupabaseAdminClient();
  const { data, error } = await withSupabaseTimeout(
    supabase
      .from("dropped_visitors")
      .select(
        "id, email, name, phone, address, postal_code, session_id, visitor_id, page, last_seen_at, created_at, dismissed_at"
      )
      .is("dismissed_at", null)
      .order("last_seen_at", { ascending: false })
      .limit(500),
    QUERY_MS
  );
  if (error) throw new Error(error.message);
  return (data ?? []) as DroppedVisitor[];
}

/** Undismissed leads last seen within `days` — the Today page's call list. */
export async function listRecentDroppedVisitors(days: number): Promise<DroppedVisitor[]> {
  const since = Date.now() - days * 86_400_000;
  const leads = await listDroppedVisitors();
  return leads.filter((lead) => Date.parse(lead.last_seen_at) >= since);
}

export async function dismissDroppedVisitors(ids: string[]): Promise<number> {
  const unique = [...new Set(ids)].filter(Boolean);
  if (unique.length === 0) return 0;
  const supabase = getSupabaseAdminClient();
  const { data, error } = await withSupabaseTimeout(
    supabase
      .from("dropped_visitors")
      .update({ dismissed_at: new Date().toISOString() })
      .in("id", unique)
      .select("id"),
    QUERY_MS
  );
  if (error) throw new Error(error.message);
  return (data ?? []).length;
}
