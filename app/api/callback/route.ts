import { after, NextResponse } from "next/server";
import { z } from "zod";
import { clientIpFromRequest } from "@/lib/analytics/rateLimit";
import { CONTACT_PHONE_DISPLAY } from "@/lib/booking";
import { hashIp } from "@/lib/chat/flow";
import { notifyCallback } from "@/lib/callbacks/notify";
import {
  CALLBACK_WHEN,
  formatSwedishPhone,
  normalizeSwedishPhone,
} from "@/lib/callbacks/shared";
import {
  CALLBACK_IP_HOURLY_MAX,
  countRecentByIp,
  createCallback,
  findRecentOpenByPhone,
} from "@/lib/callbacks/store";

export const runtime = "nodejs";
export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "no-store" };

/** What the visitor sees (Swedish). No promise of when Teo calls. */
const MESSAGES = {
  bad: "Kontrollera uppgifterna och försök igen.",
  phone: "Skriv ett svenskt telefonnummer, t.ex. 070-123 45 67.",
  rate: `Du har redan skickat flera förfrågningar. Försök igen senare eller ring ${CONTACT_PHONE_DISPLAY}.`,
  server: `Något gick fel. Försök igen om en stund eller ring ${CONTACT_PHONE_DISPLAY}.`,
} as const;

const Body = z.object({
  phone: z.string().max(60),
  name: z.string().max(200).optional(),
  when: z.enum(CALLBACK_WHEN).optional(),
  topic: z.string().max(600).optional(),
  page: z.string().max(600).optional(),
  source: z.enum(["site", "chat"]).optional(),
  /** Honeypot: hidden from people, filled in by form-filling bots. */
  website: z.string().max(500).optional(),
});

/** Same-origin only, like the chat endpoint. */
function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const host = new URL(origin).host;
    const self = request.headers.get("host");
    if (self && host === self) return true;
    const site = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).host : null;
    return host === site || host === `www.${site}` || host === "stralkastarpolering.se" || host === "www.stralkastarpolering.se";
  } catch {
    return false;
  }
}

function fail(code: keyof typeof MESSAGES, status: number) {
  return NextResponse.json({ error: { code, message: MESSAGES[code] } }, { status, headers: NO_STORE });
}

function ok() {
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/** Single-line text without control characters; empty becomes null. */
function clean(value: string | undefined, max: number): string | null {
  if (!value) return null;
  const text = value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  return text || null;
}

/** Only the path of the page the visitor was on, never a query string. */
function cleanPage(value: string | undefined): string | null {
  if (!value || !value.startsWith("/")) return null;
  const path = value.split(/[?#]/)[0] ?? "";
  return /^\/[\w\-./%]*$/.test(path) ? path.slice(0, 300) : null;
}

/**
 * "Ring mig upp": stores the request, then (after the response) pushes and
 * emails the owner. Per-IP limit of 5 an hour and a honeypot field.
 */
export async function POST(request: Request) {
  if (!originAllowed(request)) return new NextResponse(null, { status: 403 });
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) {
    return new NextResponse(null, { status: 415 });
  }

  let body: z.infer<typeof Body>;
  try {
    const raw = await request.text();
    if (raw.length > 4000) return fail("bad", 413);
    const parsed = Body.safeParse(JSON.parse(raw));
    if (!parsed.success) return fail("bad", 400);
    body = parsed.data;
  } catch {
    return fail("bad", 400);
  }

  // A bot filled the hidden field: answer like a success, store and send nothing.
  if (body.website && body.website.trim()) return ok();

  const national = normalizeSwedishPhone(body.phone);
  if (!national) return fail("phone", 400);
  const phone = formatSwedishPhone(national);

  try {
    const ipHash = hashIp(clientIpFromRequest(request)) ?? "none";
    if ((await countRecentByIp(ipHash)) >= CALLBACK_IP_HOURLY_MAX) return fail("rate", 429);

    // The same number asked a moment ago and is still waiting: one is enough.
    if (await findRecentOpenByPhone(phone)) return ok();

    const row = await createCallback({
      name: clean(body.name, 120),
      phone,
      when: body.when ?? "asap",
      topic: clean(body.topic, 300),
      page: cleanPage(body.page),
      source: body.source ?? "site",
      ipHash,
    });
    after(() => notifyCallback(row).catch((error) => console.error("[callback] notify", error)));
    return ok();
  } catch (error) {
    console.error("[callback] failed", error instanceof Error ? error.message : error);
    return fail("server", 500);
  }
}
