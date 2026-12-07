import "server-only";

import { clientIpFromRequest } from "@/lib/analytics/rateLimit";
import { CONTACT_PHONE_DISPLAY } from "@/lib/booking";
import { hashIp } from "@/lib/chat/flow";
import { getSupabaseAdminClient, withSupabaseTimeout } from "@/lib/supabase/server";

/**
 * Shared guards for the public gift card endpoints (code check, request form)
 * and the code path of the booking form. Not a route: `_lib` is private.
 *
 * Rate limits are per IP and kept in two places:
 *   1. in memory (per server instance), which costs nothing and stops bursts;
 *   2. in `chat_hits` (the chat's rate-limit table: no kind constraint, pruned
 *      after two days by the chat cron), so the limit holds across instances.
 * The stored hash is prefixed with `gc:` so the chat's own per-IP counts
 * (`chat_gate` matches the plain hash) never include these rows.
 * A database failure falls back to the in-memory limit; it never blocks a visitor.
 *
 * Code checks also have a global hourly cap across all visitors (many IPs
 * guessing codes together). It is generous, because every booking that
 * carries a code counts too.
 */

export type GiftGateKind = "check" | "request";

const GATES: Record<GiftGateKind, { kind: string; max: number; windowMs: number; globalHourlyMax?: number }> = {
  /** Code checks, plus every booking that carries a code. */
  check: { kind: "gc_check", max: 10, windowMs: 10 * 60_000, globalHourlyMax: 400 },
  /** "Beställ presentkort" requests (the route has its own global cap). */
  request: { kind: "gc_request", max: 3, windowMs: 60 * 60_000 },
};

export const GIFT_RATE_MESSAGE = `Du har försökt många gånger på kort tid. Vänta en stund och försök igen, eller ring ${CONTACT_PHONE_DISPLAY}.`;

const memory = new Map<string, number[]>();

function memoryAllowed(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (memory.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= max) {
    memory.set(key, recent);
    return false;
  }
  recent.push(now);
  memory.set(key, recent);
  if (memory.size > 5_000) {
    for (const [entryKey, stamps] of memory) {
      if (stamps.every((stamp) => now - stamp >= 60 * 60_000)) memory.delete(entryKey);
    }
  }
  return true;
}

/** Salted, shortened IP hash (same helper as the chat and callbacks), prefixed. */
export function giftIpHash(request: Request): string {
  return `gc:${hashIp(clientIpFromRequest(request)) ?? "none"}`;
}

/** Records one hit and says whether the visitor is still under the limit. */
export async function giftGate(request: Request, which: GiftGateKind): Promise<boolean> {
  const gate = GATES[which];
  const ipHash = giftIpHash(request);
  if (!memoryAllowed(`${gate.kind}|${ipHash}`, gate.max, gate.windowMs)) return false;
  // This instance's share of the global cap (cheap first line).
  if (gate.globalHourlyMax && !memoryAllowed(`${gate.kind}|*`, gate.globalHourlyMax, 60 * 60_000)) return false;

  try {
    const db = getSupabaseAdminClient();
    const since = new Date(Date.now() - gate.windowMs).toISOString();
    const { count, error } = await withSupabaseTimeout(
      db
        .from("chat_hits")
        .select("id", { count: "exact", head: true })
        .eq("ip_hash", ipHash)
        .eq("kind", gate.kind)
        .gt("created_at", since)
    );
    if (error) throw new Error(error.message);
    if ((count ?? 0) >= gate.max) return false;
    if (gate.globalHourlyMax) {
      const { count: all, error: allError } = await withSupabaseTimeout(
        db
          .from("chat_hits")
          .select("id", { count: "exact", head: true })
          .eq("kind", gate.kind)
          .gt("created_at", new Date(Date.now() - 60 * 60_000).toISOString())
      );
      if (allError) throw new Error(allError.message);
      if ((all ?? 0) >= gate.globalHourlyMax) {
        console.warn("[giftcards] global code-check cap reached", gate.kind);
        return false;
      }
    }
    const { error: insertError } = await withSupabaseTimeout(
      db.from("chat_hits").insert({ ip_hash: ipHash, kind: gate.kind, visitor_id: null })
    );
    if (insertError) throw new Error(insertError.message);
  } catch (error) {
    console.error("[giftcards] rate limit store unavailable", error instanceof Error ? error.message : error);
  }
  return true;
}

/** Same-origin only, like the chat and callback endpoints. */
export function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = new URL(origin).host;
    const self = request.headers.get("host");
    if (self && host === self) return true;
    const site = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).host : null;
    return (
      (site !== null && (host === site || host === `www.${site}`)) ||
      host === "stralkastarpolering.se" ||
      host === "www.stralkastarpolering.se"
    );
  } catch {
    return false;
  }
}

/** Reads a small JSON body; null when it is not JSON, too large or malformed. */
export async function readJsonBody(request: Request, maxBytes: number): Promise<unknown | null> {
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) return null;
  try {
    const raw = await request.text();
    if (raw.length > maxBytes) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

/** Visitor text shown to the owner as text only: links removed, lines collapsed. */
export function plainText(text: string, max: number): string {
  return text
    .replace(/https?:\/\/\S+/gi, "[link removed]")
    .replace(/www\.\S+/gi, "[link removed]")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}
