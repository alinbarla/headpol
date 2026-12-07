import { after, NextResponse } from "next/server";
import { z } from "zod";
import { clientIpFromRequest } from "@/lib/analytics/rateLimit";
import { CONTACT_PHONE_DISPLAY } from "@/lib/booking";
import { hashIp } from "@/lib/chat/flow";
import { BUSINESS_FIELD_ERRORS, validateBusiness, type BusinessField } from "@/lib/callbacks/business";
import { cleanPage, NO_STORE, originAllowed } from "@/lib/callbacks/http";
import { notifyBusinessRequest } from "@/lib/callbacks/notify";
import { formatSwedishPhone, normalizeSwedishPhone } from "@/lib/callbacks/shared";
import {
  CALLBACK_IP_HOURLY_MAX,
  countRecentByIp,
  createBusinessRequest,
  findRecentOpenBusinessByPhone,
} from "@/lib/callbacks/store";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Bytes (the form is a few hundred; the schema caps each field below this). */
const MAX_BODY_BYTES = 8000;

/** What the visitor sees (Swedish). No promise of when anyone gets in touch. */
const MESSAGES = {
  bad: "Kontrollera uppgifterna och försök igen.",
  rate: `Ni har redan skickat flera förfrågningar. Försök igen senare eller ring ${CONTACT_PHONE_DISPLAY}.`,
  server: `Något gick fel. Försök igen om en stund eller ring ${CONTACT_PHONE_DISPLAY}.`,
} as const;

/** Loose shape only; the field rules live in lib/callbacks/business.ts. */
const Body = z.object({
  company: z.string().max(400),
  name: z.string().max(300),
  phone: z.string().max(60),
  email: z.string().max(400),
  fleet: z.union([z.string().max(20), z.number()]),
  message: z.string().max(3000).optional(),
  page: z.string().max(600).optional(),
  /** Honeypot: hidden from people, filled in by form-filling bots. */
  website: z.string().max(500).optional(),
});

function fail(code: keyof typeof MESSAGES, status: number) {
  return NextResponse.json({ error: { code, message: MESSAGES[code] } }, { status, headers: NO_STORE });
}

/** A field the visitor can fix: the form puts the text next to that field. */
function fieldFail(field: BusinessField, status = 400) {
  return NextResponse.json(
    { error: { code: field, message: BUSINESS_FIELD_ERRORS[field] } },
    { status, headers: NO_STORE }
  );
}

function ok() {
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/**
 * Business quote request from /foretag. Stored in callback_requests with
 * source 'business' (the server sets it, the client can't), then a push and an
 * owner email after the response. Same limits as "Ring mig upp": 5 an hour per
 * IP across both forms, a honeypot, same-origin only, and a 30-minute
 * double-tap guard per phone number. Nothing is emailed to the visitor.
 */
export async function POST(request: Request) {
  if (!originAllowed(request)) return new NextResponse(null, { status: 403 });
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) {
    return new NextResponse(null, { status: 415 });
  }

  // Refuse a missing or oversized body before reading it, and apply the
  // per-IP limit before any parsing.
  const lengthHeader = request.headers.get("content-length");
  const length = lengthHeader === null || lengthHeader.trim() === "" ? NaN : Number(lengthHeader);
  if (!Number.isFinite(length) || length <= 0 || length > MAX_BODY_BYTES) return fail("bad", 413);

  const ipHash = hashIp(clientIpFromRequest(request)) ?? "none";
  try {
    if ((await countRecentByIp(ipHash)) >= CALLBACK_IP_HOURLY_MAX) return fail("rate", 429);
  } catch (error) {
    console.error("[business] rate check failed", error instanceof Error ? error.message : error);
    return fail("server", 500);
  }

  let body: z.infer<typeof Body>;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return fail("bad", 413);
    const parsed = Body.safeParse(JSON.parse(raw));
    if (!parsed.success) return fail("bad", 400);
    body = parsed.data;
  } catch {
    return fail("bad", 400);
  }

  // A bot filled the hidden field: answer like a success, store and send nothing.
  if (body.website && body.website.trim()) return ok();

  const checked = validateBusiness(body);
  if (!checked.ok) {
    const first = (["company", "name", "phone", "email", "fleet", "message"] as const).find(
      (field) => checked.errors[field]
    );
    return first ? fieldFail(first) : fail("bad", 400);
  }

  const national = normalizeSwedishPhone(body.phone);
  if (!national) return fieldFail("phone");
  const phone = formatSwedishPhone(national);

  try {
    // The same number sent a business request a moment ago and it is still waiting.
    if (await findRecentOpenBusinessByPhone(phone)) return ok();

    const row = await createBusinessRequest({
      ...checked.value,
      phone,
      page: cleanPage(body.page),
      ipHash,
    });
    after(() => notifyBusinessRequest(row).catch((error) => console.error("[business] notify", error)));
    return ok();
  } catch (error) {
    console.error("[business] failed", error instanceof Error ? error.message : error);
    return fail("server", 500);
  }
}
