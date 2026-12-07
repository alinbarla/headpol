import { after, NextResponse } from "next/server";
import { z } from "zod";
import { CONTACT_PHONE_DISPLAY, formatOre } from "@/lib/booking";
import { escapeHtml, sendOwnerMail } from "@/lib/bookingNotify";
import { formatSwedishPhone, normalizeSwedishPhone } from "@/lib/callbacks/shared";
import { maskGiftCardCode } from "@/lib/giftcards/code";
import { createGiftCard, shortError } from "@/lib/giftcards/engine";
import type { GiftCardRecord } from "@/lib/giftcards/types";
import { pushToOwner } from "@/lib/push";
import { getSupabaseAdminClient, withSupabaseTimeout } from "@/lib/supabase/server";
import { GIFT_RATE_MESSAGE, giftGate, originAllowed, plainText, readJsonBody } from "../_lib/guard";

export const runtime = "nodejs";
export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "no-store" };

const ADMIN_ORIGIN = (() => {
  const host = process.env.ADMIN_HOST?.trim() || "admin.stralkastarpolering.se";
  return `https://${host}`;
})();

/** Website requests from everyone in one hour before new ones wait (caps mail to strangers). */
const REQUESTS_HOURLY_MAX = 20;

/**
 * Strict email: zod's validator, and none of the characters that could add a
 * second recipient or a header (`,;<>"`) or any whitespace. The address is
 * only mailed once Teo issues the paid card; nothing goes to it now.
 */
function validEmail(value: string): boolean {
  if (!value || value.length > 200 || /[\s,;<>"]/.test(value)) return false;
  return z.email().safeParse(value).success;
}

/** What the visitor sees (Swedish). No promise of when Teo gets in touch. */
const MESSAGES = {
  bad: "Kontrollera uppgifterna och försök igen.",
  name: "Skriv ditt namn.",
  email: "Kontrollera e-postadressen.",
  phone: "Skriv ett svenskt telefonnummer, t.ex. 070-123 45 67.",
  amount: "Välj ett belopp mellan 100 och 20 000 kr.",
  message: "Hälsningen får vara högst 300 tecken.",
  rate: GIFT_RATE_MESSAGE,
  busy: `Vi har fått många beställningar just nu. Försök igen om en stund eller ring ${CONTACT_PHONE_DISPLAY}.`,
  server: `Något gick fel. Försök igen om en stund eller ring ${CONTACT_PHONE_DISPLAY}.`,
} as const;

type ErrorCode = keyof typeof MESSAGES;

const Body = z.object({
  name: z.string().max(200),
  email: z.string().max(200),
  phone: z.string().max(60),
  amountKr: z.number(),
  recipientName: z.string().max(200).optional(),
  message: z.string().max(1000).optional(),
  /** Honeypot: hidden from people, filled in by form-filling bots. */
  website: z.string().max(500).optional(),
});

function fail(code: ErrorCode, status: number) {
  return NextResponse.json({ ok: false, error: { code, message: MESSAGES[code] } }, { status, headers: NO_STORE });
}

function ok() {
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/** Single line, no control characters; empty becomes null. */
function clean(value: string | undefined, max: number): string | null {
  if (!value) return null;
  const text = value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  return text || null;
}

/** The greeting keeps its line breaks (it is printed on the card). */
function cleanGreeting(value: string | undefined): string | null {
  if (!value) return null;
  const text = value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text || null;
}

async function recentRequestCount(): Promise<number> {
  const since = new Date(Date.now() - 60 * 60_000).toISOString();
  const { count, error } = await withSupabaseTimeout(
    getSupabaseAdminClient()
      .from("gift_cards")
      .select("id", { count: "exact", head: true })
      .eq("created_by", "request")
      .gt("created_at", since)
  );
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/**
 * "Beställ presentkort" on /presentkort. Stores a pending paid card (shown in
 * the admin under Website requests); Teo collects the payment and presses
 * "Issue & send". Per-IP limit of 3 an hour, a global hourly cap, a honeypot.
 * Teo's push and email go out after the response and never fail the request.
 * Nothing is emailed to the typed address now (it could be anyone's): the
 * page confirms the order, Teo contacts the buyer, and the card itself is
 * emailed only when Teo issues it after payment.
 */
export async function POST(request: Request) {
  if (!originAllowed(request)) return new NextResponse(null, { status: 403 });

  const raw = await readJsonBody(request, 4000);
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return fail("bad", 400);
  const body = parsed.data;

  // A bot filled the hidden field: answer like a success, store and send nothing.
  if (body.website && body.website.trim()) return ok();

  const name = clean(body.name, 120);
  if (!name || name.length < 2) return fail("name", 400);

  const email = body.email.trim().toLowerCase();
  if (!validEmail(email)) return fail("email", 400);

  const national = normalizeSwedishPhone(body.phone);
  if (!national) return fail("phone", 400);
  const phone = formatSwedishPhone(national);

  const amountKr = body.amountKr;
  if (!Number.isInteger(amountKr) || amountKr < 100 || amountKr > 20_000) return fail("amount", 400);

  const greeting = cleanGreeting(body.message);
  if (greeting && greeting.length > 300) return fail("message", 400);
  const recipientName = clean(body.recipientName, 120);

  try {
    if (!(await giftGate(request, "request"))) return fail("rate", 429);
    if ((await recentRequestCount()) >= REQUESTS_HOURLY_MAX) return fail("busy", 429);

    const created = await createGiftCard({
      kind: "paid",
      createdBy: "request",
      valueOre: amountKr * 100,
      ownerName: name,
      ownerEmail: email,
      ownerPhone: phone,
      recipientName,
      message: greeting,
    });
    if (!created.ok) {
      console.error("[giftcards] request not stored", shortError(created.error));
      return fail("server", 500);
    }

    const card = created.card;
    after(() => notifyGiftCardRequest(card));
    return ok();
  } catch (error) {
    console.error("[giftcards] request failed", shortError(error));
    return fail("server", 500);
  }
}

async function notifyGiftCardRequest(card: GiftCardRecord): Promise<void> {
  const amount = formatOre(card.value_ore);
  const name = plainText(card.owner_name ?? "", 80);
  const phone = card.owner_phone ?? "";

  try {
    await pushToOwner({
      title: `Gift card request: ${amount}`,
      body: `${name} · ${phone}`.slice(0, 160),
      url: "/gift-cards?status=requests",
      tag: `giftcard-${card.id}`,
    });
  } catch (error) {
    console.error("[giftcards] request push failed", shortError(error));
  }

  try {
    const lines = [
      `Amount: ${escapeHtml(amount)}`,
      `Buyer: ${escapeHtml(name)}`,
      `Email: ${escapeHtml(card.owner_email ?? "")}`,
      `Phone: ${escapeHtml(phone)}`,
      card.recipient_name ? `For: ${escapeHtml(plainText(card.recipient_name, 120))}` : null,
      card.message ? `Greeting on the card: ${escapeHtml(plainText(card.message, 300))}` : null,
      `Code (not active until issued): ${escapeHtml(maskGiftCardCode(card.code))} (full code in Gift cards)`,
    ].filter(Boolean);
    await sendOwnerMail({
      subject: `Gift card request: ${amount} from ${name}`.slice(0, 120),
      html: `
        <p>Someone asked to buy a gift card on the website. It is waiting as <strong>pending</strong>.</p>
        <p>${lines.join("<br/>")}</p>
        <p>Contact the buyer about payment (Swish or cash). Once paid, open
        <a href="${ADMIN_ORIGIN}/gift-cards?status=requests">Gift cards → Website requests</a>
        and press <strong>Issue &amp; send</strong>: the buyer gets the card as a PDF by email.
        Cancel the request there if it was not serious.</p>
      `,
    });
  } catch (error) {
    console.error("[giftcards] request owner mail failed", shortError(error));
  }
}
