import "server-only";

/**
 * Gift card engine (docs/sales-tools/PLAN.md → Gift cards). Server only.
 *
 * Public API (also used by the website, agent B):
 *   createGiftCard(input)             → create a card (always `pending`)
 *   issueGiftCard(id)                 → pending → active, set expiry, email the PDF
 *   resendGiftCard(id)                → email an active card again
 *   cancelGiftCard(id)                → void a pending/active card
 *   renderGiftCardPdfForCard(card)    → PDF bytes (Uint8Array)
 *   checkCodeForBooking(input)        → can this code take money off this booking?
 *   reserveCode(input)                → reserve the card on a booking, lower its price
 *   releaseBookingReservation(id)     → give the card back (cancel / no-show / expired)
 *   moveBookingReservation(from, to)  → move a reservation to another booking row
 *
 * Reserve, release, move and spend each run as one SQL function (migration
 * 202612080001: reserve_gift_card, release_gift_card_reservation,
 * move_gift_card_reservation, spend_gift_card_redemption). Each locks the
 * booking and card rows, checks status/balance/expiry under the lock and
 * writes the redemption and the booking money together, raising (and so
 * rolling back) on any mismatch. The unique indexes stay as the backstop:
 * one open reservation per card, one code per booking, one giveaway per job,
 * one reward per used card. The eligibility rules that depend on who the
 * customer is (first-time customer, not the giver, one giveaway code at a
 * time) are checked here in TypeScript before the call.
 *
 * Money rule: bookings.price_ore is the amount to collect after the job;
 * bookings.discount_ore is what the card took off. This module is the only
 * writer of both for gift cards: reserveCode lowers the price, release puts it
 * back, adding a paid card to a job raises it.
 */

import { sendSiteMail } from "@/lib/bookingNotify";
import { SITE_URL } from "@/lib/seo";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { addDaysToDateKey, stockholmDateKey, stockholmDateTimeToInstant } from "@/lib/time";
import { normalizeGiftCardCode, generateGiftCardCode } from "./code";
import { buildGiftCardEmail } from "./email";
import { giftCardPdfFilename, renderGiftCardPdf } from "./pdf";
import {
  cleanMessage,
  cleanText,
  evaluateCard,
  normalizeEmail,
  normalizePhone,
  normalizePostalCode,
  samePerson,
  samePlace,
  visitorMessage,
  type CodeRefusal,
  type Contact,
  type Place,
} from "./rules";
import { getGiftCardSettings, type GiftCardSettings } from "./settings";
import {
  GIFT_CARD_COLUMNS,
  LIMITS,
  PAID_MAX_ORE,
  PAID_MIN_ORE,
  REDEMPTION_COLUMNS,
  type GiftCardCreatedBy,
  type GiftCardKind,
  type GiftCardRecord,
  type GiftCardRedemptionRecord,
} from "./types";

export type { CodeRefusal } from "./rules";

const db = () => getSupabaseAdminClient();

type DbError = { code?: string; message?: string; details?: string } | null;

function isUniqueViolation(error: DbError, constraint?: string): boolean {
  if (!error || error.code !== "23505") return false;
  if (!constraint) return true;
  return `${error.message ?? ""} ${error.details ?? ""}`.includes(constraint);
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

/** Error text for logs and the card's email_error: one line, SMTP chatter cut short. */
export function shortError(error: unknown, max = 200): string {
  return errorText(error).replace(/\s+/g, " ").trim().slice(0, max);
}

const EMAIL_PATTERN = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

/** Would createGiftCard accept this as the owner's email? */
export function isValidOwnerEmail(value: string | null | undefined): boolean {
  const email = value?.trim().toLowerCase() ?? "";
  return EMAIL_PATTERN.test(email) && email.length <= LIMITS.email;
}

/** End of the day `days` from today, Stockholm time (a card is valid through that date). */
export function expiryFromToday(days: number, now: Date = new Date()): string {
  const dateKey = addDaysToDateKey(stockholmDateKey(now), days);
  return new Date(stockholmDateTimeToInstant(dateKey, "23:59").getTime() + 59_000).toISOString();
}

function validDaysFor(kind: GiftCardKind, settings: GiftCardSettings): number {
  if (kind === "giveaway") return settings.giveawayValidDays;
  if (kind === "reward") return settings.rewardValidDays;
  return settings.paidValidDays;
}

// -- Reads --------------------------------------------------------------------

export async function getGiftCard(id: string): Promise<GiftCardRecord | null> {
  const { data, error } = await db().from("gift_cards").select(GIFT_CARD_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as GiftCardRecord | null) ?? null;
}

export async function getGiftCardByCode(code: string): Promise<GiftCardRecord | null> {
  const normalized = normalizeGiftCardCode(code);
  if (!normalized) return null;
  const { data, error } = await db()
    .from("gift_cards")
    .select(GIFT_CARD_COLUMNS)
    .eq("code", normalized)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as GiftCardRecord | null) ?? null;
}

// -- Create -------------------------------------------------------------------

export type CreateGiftCardInput = {
  kind: GiftCardKind;
  /** "admin" (by hand, or added to a booking), "request" (website form), "system" (lifecycle). */
  createdBy: GiftCardCreatedBy;
  /** Öre. Paid cards: 10 000–2 000 000 (100–20 000 kr). */
  valueOre: number;
  /** Who gets the email with the PDF (buyer / giver / customer). */
  ownerName?: string | null;
  ownerEmail?: string | null;
  ownerPhone?: string | null;
  /** Printed on the PDF (paid cards). */
  recipientName?: string | null;
  message?: string | null;
  /** Internal note for the owner (admin only). */
  note?: string | null;
  /** Giveaway: the completed job. Paid add-on: the job it is paid with. */
  sourceBookingId?: string | null;
  /** Reward: the card whose use earned it. */
  parentCardId?: string | null;
};

export type CreateGiftCardResult =
  | { ok: true; card: GiftCardRecord; /** true when an idempotent duplicate already existed */ existing: boolean }
  | { ok: false; error: string };

/**
 * Creates a card in status `pending` (nothing is emailed). Call issueGiftCard
 * to activate and send it. Giveaway (one per source booking) and reward (one
 * per parent card) are idempotent: a second call returns the existing card
 * with `existing: true`.
 */
export async function createGiftCard(input: CreateGiftCardInput): Promise<CreateGiftCardResult> {
  const value = Math.round(Number(input.valueOre));
  if (!Number.isFinite(value) || value <= 0 || value > PAID_MAX_ORE) {
    return { ok: false, error: "Invalid value" };
  }
  if (input.kind === "paid" && (value < PAID_MIN_ORE || value > PAID_MAX_ORE)) {
    return { ok: false, error: "A gift card is 100–20 000 kr" };
  }
  if (input.kind === "giveaway" && !input.sourceBookingId) {
    return { ok: false, error: "A giveaway card needs its booking" };
  }
  if (input.kind === "reward" && !input.parentCardId) {
    return { ok: false, error: "A reward card needs the card that earned it" };
  }

  // Always stored lower-cased, so lookups (reward cap) use plain equality.
  const email = input.ownerEmail?.trim() ? input.ownerEmail.trim().toLowerCase() : null;
  if (email && (!EMAIL_PATTERN.test(email) || email.length > LIMITS.email)) {
    return { ok: false, error: "Invalid email address" };
  }

  const row = {
    kind: input.kind,
    status: "pending" as const,
    value_ore: value,
    balance_ore: value,
    source_booking_id: input.sourceBookingId ?? null,
    parent_card_id: input.parentCardId ?? null,
    owner_name: cleanText(input.ownerName, LIMITS.name),
    owner_email: email,
    owner_phone: cleanText(input.ownerPhone, LIMITS.phone),
    recipient_name: cleanText(input.recipientName, LIMITS.name),
    message: cleanMessage(input.message, LIMITS.message),
    new_customers_only: input.kind === "giveaway",
    created_by: input.createdBy,
    note: cleanText(input.note, LIMITS.note),
  };

  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await db()
      .from("gift_cards")
      .insert({ ...row, code: generateGiftCardCode() })
      .select(GIFT_CARD_COLUMNS)
      .single();
    if (!error) return { ok: true, card: data as GiftCardRecord, existing: false };
    if (isUniqueViolation(error, "gift_cards_code_key")) continue;
    if (isUniqueViolation(error, "gift_cards_one_giveaway_per_booking") && row.source_booking_id) {
      const existing = await findOne("source_booking_id", row.source_booking_id, "giveaway");
      if (existing) return { ok: true, card: existing, existing: true };
    }
    if (isUniqueViolation(error, "gift_cards_one_reward_per_parent") && row.parent_card_id) {
      const existing = await findOne("parent_card_id", row.parent_card_id, "reward");
      if (existing) return { ok: true, card: existing, existing: true };
    }
    return { ok: false, error: error.message };
  }
  return { ok: false, error: "Could not find a free code, try again" };
}

async function findOne(
  column: "source_booking_id" | "parent_card_id",
  value: string,
  kind: GiftCardKind
): Promise<GiftCardRecord | null> {
  const { data } = await db()
    .from("gift_cards")
    .select(GIFT_CARD_COLUMNS)
    .eq(column, value)
    .eq("kind", kind)
    .maybeSingle();
  return (data as GiftCardRecord | null) ?? null;
}

// -- Issue, send, cancel --------------------------------------------------------

export type DeliveryResult = { emailed: boolean; emailError: string | null };

export type IssueResult =
  | ({ ok: true; card: GiftCardRecord; /** false when it was already active */ issued: boolean } & DeliveryResult)
  | { ok: false; error: string };

/**
 * pending → active: sets issued_at and expires_at (from settings), renders the
 * PDF and emails it. Only the call that flips the status sends the email, so
 * double clicks and retries never send twice. Mail failures are stored on the
 * card (email_error) and returned, never thrown.
 */
export async function issueGiftCard(id: string): Promise<IssueResult> {
  try {
    const card = await getGiftCard(id);
    if (!card) return { ok: false, error: "Gift card not found" };
    if (card.status === "cancelled") return { ok: false, error: "The card is cancelled" };
    if (card.status !== "pending") {
      return { ok: true, card, issued: false, emailed: false, emailError: null };
    }

    const settings = await getGiftCardSettings();
    const now = new Date();
    const { data, error } = await db()
      .from("gift_cards")
      .update({
        status: "active",
        issued_at: now.toISOString(),
        expires_at: expiryFromToday(validDaysFor(card.kind, settings), now),
        updated_at: now.toISOString(),
      })
      .eq("id", id)
      .eq("status", "pending")
      .select(GIFT_CARD_COLUMNS);
    if (error) return { ok: false, error: error.message };
    const issued = (data as GiftCardRecord[] | null)?.[0];
    if (!issued) {
      // Someone else issued (or cancelled) it in the meantime.
      const current = await getGiftCard(id);
      if (!current || current.status === "cancelled") return { ok: false, error: "The card is cancelled" };
      return { ok: true, card: current, issued: false, emailed: false, emailError: null };
    }

    const delivery = await deliverGiftCard(issued, settings);
    return { ok: true, card: issued, issued: true, ...delivery };
  } catch (error) {
    return { ok: false, error: errorText(error) };
  }
}

/** Emails an active card again (admin "Resend"). */
export async function resendGiftCard(id: string): Promise<
  ({ ok: true } & DeliveryResult) | { ok: false; error: string }
> {
  try {
    const card = await getGiftCard(id);
    if (!card) return { ok: false, error: "Gift card not found" };
    if (card.status !== "active") return { ok: false, error: "Only active cards can be sent" };
    return { ok: true, ...(await deliverGiftCard(card)) };
  } catch (error) {
    return { ok: false, error: errorText(error) };
  }
}

export async function renderGiftCardPdfForCard(card: GiftCardRecord): Promise<Uint8Array> {
  return renderGiftCardPdf(card, { siteUrl: SITE_URL });
}

async function deliverGiftCard(
  card: GiftCardRecord,
  knownSettings?: GiftCardSettings
): Promise<DeliveryResult> {
  const to = normalizeEmail(card.owner_email);
  if (!to) {
    const message = "No email address on the card. Download the PDF and hand it over.";
    await stampEmail(card.id, null, message);
    return { emailed: false, emailError: message };
  }
  try {
    const settings = knownSettings ?? (await getGiftCardSettings());
    let parentKind: GiftCardKind | null = null;
    if (card.kind === "reward" && card.parent_card_id) {
      parentKind = (await getGiftCard(card.parent_card_id))?.kind ?? null;
    }
    const pdf = await renderGiftCardPdfForCard(card);
    const mail = buildGiftCardEmail(card, {
      siteUrl: SITE_URL,
      rewardValueOre: card.kind !== "reward" && settings.rewardEnabled ? settings.rewardValueOre : null,
      parentKind,
    });
    await sendSiteMail({
      to,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      attachments: [
        { filename: giftCardPdfFilename(card.code), content: pdf, contentType: "application/pdf" },
      ],
    });
    await stampEmail(card.id, new Date().toISOString(), null);
    return { emailed: true, emailError: null };
  } catch (error) {
    // Card id only (the code is a bearer secret); SMTP errors cut short.
    const message = shortError(error) || "Email failed";
    console.error("[giftcards] email failed", card.id, message);
    await stampEmail(card.id, null, message);
    return { emailed: false, emailError: message };
  }
}

async function stampEmail(id: string, sentAt: string | null, emailError: string | null) {
  const patch: Record<string, unknown> = {
    email_error: emailError ? emailError.slice(0, LIMITS.emailError) : null,
    updated_at: new Date().toISOString(),
  };
  if (sentAt) patch.email_sent_at = sentAt;
  const { error } = await db().from("gift_cards").update(patch).eq("id", id);
  if (error) console.error("[giftcards] could not stamp email result", id, error.message);
}

/**
 * Voids a pending or active card. An open reservation is released (the
 * booking gets its full price back) and a pending card that was added to a
 * job is taken off that job's amount to collect.
 */
export async function cancelGiftCard(id: string): Promise<{ ok: true; card: GiftCardRecord } | { ok: false; error: string }> {
  try {
    const card = await getGiftCard(id);
    if (!card) return { ok: false, error: "Gift card not found" };
    if (card.status !== "pending" && card.status !== "active") {
      return { ok: false, error: `A ${card.status} card can't be cancelled` };
    }
    const now = new Date().toISOString();
    const { data, error } = await db()
      .from("gift_cards")
      .update({ status: "cancelled", cancelled_at: now, updated_at: now })
      .eq("id", id)
      .eq("status", card.status)
      .select(GIFT_CARD_COLUMNS);
    if (error) return { ok: false, error: error.message };
    const cancelled = (data as GiftCardRecord[] | null)?.[0];
    if (!cancelled) return { ok: false, error: "The card changed meanwhile, reload and try again" };

    const { data: open } = await db()
      .from("gift_card_redemptions")
      .select(REDEMPTION_COLUMNS)
      .eq("gift_card_id", id)
      .eq("status", "reserved");
    for (const row of (open ?? []) as GiftCardRedemptionRecord[]) {
      try {
        await releaseRedemption(row);
      } catch (error) {
        // The card is cancelled either way; the booking keeps its discount
        // until Teo removes the code on the booking ("Remove code").
        console.error("[giftcards] release on cancel failed", row.id, shortError(error));
      }
    }

    if (card.status === "pending" && card.kind === "paid" && card.source_booking_id) {
      await adjustBookingMoney(card.source_booking_id, { priceDelta: -card.value_ore });
    }
    return { ok: true, card: cancelled };
  } catch (error) {
    return { ok: false, error: errorText(error) };
  }
}

/**
 * Cancels the pending paid add-on cards of bookings about to be deleted (they
 * would otherwise lose their job and could be issued unpaid). Giveaway and
 * reward cards earned by the job are left alone.
 */
export async function cancelPendingCardsForBookings(bookingIds: string[]): Promise<void> {
  if (bookingIds.length === 0) return;
  try {
    const { data } = await db()
      .from("gift_cards")
      .select("id")
      .in("source_booking_id", bookingIds)
      .eq("kind", "paid")
      .eq("status", "pending");
    for (const row of (data ?? []) as Array<{ id: string }>) {
      const now = new Date().toISOString();
      await db()
        .from("gift_cards")
        .update({ status: "cancelled", cancelled_at: now, updated_at: now, note: "Booking deleted" })
        .eq("id", row.id)
        .eq("status", "pending");
    }
  } catch (error) {
    console.error("[giftcards] cancel pending cards for deleted bookings failed", shortError(error));
  }
}

/**
 * Releases the open reservations of bookings about to be deleted, so their
 * cards are free again (the redemption row survives the delete with a null
 * booking_id, and a reserved one would otherwise lock the card). Never throws.
 */
export async function releaseReservationsForBookings(bookingIds: string[]): Promise<void> {
  if (bookingIds.length === 0) return;
  try {
    // Only the bookings that hold a reservation (bulk deletes pass many ids).
    const held: string[] = [];
    for (let i = 0; i < bookingIds.length; i += 100) {
      const { data, error } = await db()
        .from("gift_card_redemptions")
        .select("booking_id")
        .eq("status", "reserved")
        .in("booking_id", bookingIds.slice(i, i + 100));
      if (error) throw new Error(error.message);
      for (const row of (data ?? []) as Array<{ booking_id: string | null }>) {
        if (row.booking_id) held.push(row.booking_id);
      }
    }
    for (const id of held) {
      await releaseReservationForBooking(id);
    }
  } catch (error) {
    // The reconcile pass releases anything left (booking_id null after the delete).
    console.error("[giftcards] release before delete failed", shortError(error));
  }
}

/**
 * Reserved rows whose booking was deleted (booking_id null): released, with
 * no booking money to restore. Returns how many. Used by the reconcile pass.
 */
export async function releaseOrphanReservations(): Promise<number> {
  const { data, error } = await db()
    .from("gift_card_redemptions")
    .update({ status: "released", released_at: new Date().toISOString() })
    .is("booking_id", null)
    .eq("status", "reserved")
    .select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).length;
}

// -- Booking money --------------------------------------------------------------

/**
 * Compare-and-swap on the booking's price/discount so two writers can't
 * overwrite each other. Neither value goes below 0.
 */
export async function adjustBookingMoney(
  bookingId: string,
  change: { priceDelta?: number; discountDelta?: number }
): Promise<boolean> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data: booking, error } = await db()
      .from("bookings")
      .select("price_ore, discount_ore")
      .eq("id", bookingId)
      .maybeSingle();
    if (error || !booking) return false;
    const price = Number(booking.price_ore) || 0;
    const discount = Number(booking.discount_ore) || 0;
    const { data: updated, error: updateError } = await db()
      .from("bookings")
      .update({
        price_ore: Math.max(0, price + (change.priceDelta ?? 0)),
        discount_ore: Math.max(0, discount + (change.discountDelta ?? 0)),
      })
      .eq("id", bookingId)
      .eq("price_ore", price)
      .eq("discount_ore", discount)
      .select("id");
    if (updateError) return false;
    if ((updated ?? []).length > 0) return true;
  }
  console.error("[giftcards] booking money update kept conflicting", bookingId);
  return false;
}

// -- Codes on bookings -----------------------------------------------------------

export type CheckCodeInput = {
  /** What the visitor typed; normalised here ("sp abcd 2345" works). */
  code: string;
  /** The booking's customer, for the giveaway first-time / giver rules. */
  email?: string | null;
  phone?: string | null;
  /** Street address and postal code: a household that has booked before is not a first-time customer. */
  address?: string | null;
  postalCode?: string | null;
  /** The price the card would take money off (öre). */
  priceOre: number;
  /** The booking being checked, so its own reservation/completion is ignored. */
  excludeBookingId?: string | null;
};

/** Safe to send to the browser (no owner details). */
export type GiftCardSummary = {
  code: string;
  kind: GiftCardKind;
  balanceOre: number;
  expiresAt: string | null;
};

export type CheckCodeResult =
  | { ok: true; card: GiftCardRecord; summary: GiftCardSummary; discountOre: number }
  | {
      ok: false;
      /** For logs and the admin only: never show it to a visitor. */
      reason: CodeRefusal;
      /** Uniform Swedish text, safe to show to a visitor. */
      message: string;
    };

function refuse(reason: CodeRefusal): Extract<CheckCodeResult, { ok: false }> {
  return { ok: false, reason, message: visitorMessage(reason) };
}

function summarize(card: GiftCardRecord): GiftCardSummary {
  return { code: card.code, kind: card.kind, balanceOre: card.balance_ore, expiresAt: card.expires_at };
}

/**
 * Can `code` take money off a booking for this customer at this price?
 * Read-only. Does not rate-limit: callers facing the public must do that.
 */
export async function checkCodeForBooking(input: CheckCodeInput): Promise<CheckCodeResult> {
  const code = normalizeGiftCardCode(input.code);
  if (!code) return refuse("format");
  try {
    const card = await getGiftCardByCode(code);
    if (!card) return refuse("not_found");

    const contact: Contact = { email: input.email, phone: input.phone };
    const place: Place = { address: input.address, postalCode: input.postalCode };
    const exclude = input.excludeBookingId ?? null;
    const needsFirstTime = card.kind === "giveaway" || card.new_customers_only;
    // The public code check has no customer yet: these rules run at booking time.
    const knowsPerson = Boolean(contact.email || contact.phone || place.address);
    const checkPerson = needsFirstTime && card.status === "active" && knowsPerson;
    const [returningCustomer, reservedElsewhere, giveawayHeld] = await Promise.all([
      checkPerson ? hasCompletedBooking(contact, exclude, place) : Promise.resolve(false),
      card.status === "active" ? isReservedElsewhere(card.id, exclude) : Promise.resolve(false),
      checkPerson ? holdsOpenGiveaway(contact, place, card.id, exclude) : Promise.resolve(false),
    ]);

    const verdict = evaluateCard({
      card,
      customer: contact,
      priceOre: input.priceOre,
      returningCustomer,
      reservedElsewhere,
    });
    if (!verdict.ok) return refuse(verdict.reason);
    // One giveaway code at a time per person: a second friend's code waits
    // until the first job is done (and then the first-time rule applies).
    if (giveawayHeld) return refuse("giveaway_held");
    return { ok: true, card, summary: summarize(card), discountOre: verdict.discountOre };
  } catch (error) {
    console.error("[giftcards] code check failed", shortError(error));
    return refuse("error");
  }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

type BookingContactRow = {
  id: string;
  customer_email: string | null;
  customer_phone: string | null;
  customer_address: string | null;
  customer_postal_code: string | null;
};

const BOOKING_CONTACT_COLUMNS = "id, customer_email, customer_phone, customer_address, customer_postal_code";

function rowContact(row: BookingContactRow): Contact {
  return { email: row.customer_email, phone: row.customer_phone };
}

function rowPlace(row: BookingContactRow): Place {
  return { address: row.customer_address, postalCode: row.customer_postal_code };
}

/**
 * Earlier Completed booking by the same person: same email or phone
 * (normalised), or the same street address and postal code (a household that
 * booked under another email or phone).
 */
export async function hasCompletedBooking(
  contact: Contact,
  excludeBookingId: string | null,
  place: Place = {}
): Promise<boolean> {
  const email = normalizeEmail(contact.email);
  const phone = normalizePhone(contact.phone);
  const postal = normalizePostalCode(place.postalCode) ?? normalizePostalCode(place.address);
  if (!email && !phone && !postal) return false;

  const base = () => {
    let query = db().from("bookings").select(BOOKING_CONTACT_COLUMNS).eq("status", "completed");
    if (excludeBookingId) query = query.neq("id", excludeBookingId);
    return query;
  };
  const queries = [];
  if (email) queries.push(base().ilike("customer_email", escapeLike(email)).limit(20));
  if (phone) {
    // Stored as typed ("070-123 45 67"): match the digits in order, then compare exactly.
    queries.push(base().ilike("customer_phone", `%${phone.split("").join("%")}%`).limit(50));
  }
  if (postal && place.address) {
    const spaced = `${postal.slice(0, 3)} ${postal.slice(3)}`;
    // Web bookings store the postal code in its own column; admin bookings only in the address.
    queries.push(base().in("customer_postal_code", [postal, spaced]).limit(100));
    queries.push(base().ilike("customer_address", `%${spaced}%`).limit(100));
    queries.push(base().ilike("customer_address", `%${postal}%`).limit(100));
  }

  const results = await Promise.all(queries);
  for (const result of results) {
    if (result.error) throw new Error(result.error.message);
    for (const row of (result.data ?? []) as BookingContactRow[]) {
      if (samePerson(contact, rowContact(row)) || samePlace(place, rowPlace(row))) return true;
    }
  }
  return false;
}

/**
 * Does this person (email, phone or address) already hold another giveaway
 * code on an open booking? Reserved rows are few (open jobs only), so they
 * are read and compared here.
 */
async function holdsOpenGiveaway(
  contact: Contact,
  place: Place,
  cardId: string,
  excludeBookingId: string | null
): Promise<boolean> {
  const { data, error } = await db()
    .from("gift_card_redemptions")
    .select(`gift_card_id, booking_id, card:gift_cards(kind), booking:bookings(${BOOKING_CONTACT_COLUMNS})`)
    .eq("status", "reserved")
    .neq("gift_card_id", cardId)
    .limit(500);
  if (error) throw new Error(error.message);
  for (const row of (data ?? []) as unknown as Array<{
    booking_id: string | null;
    card: { kind: string } | null;
    booking: BookingContactRow | null;
  }>) {
    if (row.card?.kind !== "giveaway") continue;
    if (!row.booking || row.booking_id === excludeBookingId) continue;
    if (samePerson(contact, rowContact(row.booking)) || samePlace(place, rowPlace(row.booking))) return true;
  }
  return false;
}

async function isReservedElsewhere(cardId: string, excludeBookingId: string | null): Promise<boolean> {
  let query = db()
    .from("gift_card_redemptions")
    .select("id")
    .eq("gift_card_id", cardId)
    .eq("status", "reserved");
  if (excludeBookingId) query = query.neq("booking_id", excludeBookingId);
  const { data, error } = await query.limit(1);
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

export type ReserveCodeInput = {
  code: string;
  /** The booking row, already inserted. */
  bookingId: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  postalCode?: string | null;
  /** The product price the card may take money off (öre). */
  priceOre: number;
};

export type ReserveCodeResult =
  | { ok: true; card: GiftCardRecord; summary: GiftCardSummary; discountOre: number; redemptionId: string }
  | Extract<CheckCodeResult, { ok: false }>;

/** What reserve_gift_card answers besides 'ok', as a refusal. */
const RESERVE_OUTCOMES: Record<string, CodeRefusal> = {
  booking_missing: "error",
  not_active: "not_active",
  not_found: "not_found",
  used: "used",
  expired: "expired",
  reserved: "reserved",
  already_applied: "already_applied",
  nothing_to_discount: "nothing_to_discount",
};

/**
 * Reserves the card on the booking and lowers the booking's price_ore by the
 * discount (discount_ore records it), in one SQL transaction
 * (reserve_gift_card). The person rules are checked first; status, balance,
 * expiry and "one open reservation" are checked again under the row locks.
 * Calling it again for the same booking and card returns the existing
 * reservation.
 */
export async function reserveCode(input: ReserveCodeInput): Promise<ReserveCodeResult> {
  try {
    const { data: booking, error: bookingError } = await db()
      .from("bookings")
      .select("id, status, price_ore")
      .eq("id", input.bookingId)
      .maybeSingle();
    if (bookingError || !booking) return refuse("error");
    if (["cancelled", "expired", "no_show", "completed"].includes(String(booking.status))) {
      return refuse("not_active");
    }

    // Already reserved on this booking (retry / double submit)?
    const existing = await redemptionForBooking(input.bookingId);
    const code = normalizeGiftCardCode(input.code);
    if (existing && existing.status === "reserved") {
      const card = await getGiftCard(existing.gift_card_id);
      if (card && card.code === code) {
        return { ok: true, card, summary: summarize(card), discountOre: existing.amount_ore, redemptionId: existing.id };
      }
      return refuse("already_applied");
    }
    if (existing && existing.status === "redeemed") return refuse("already_applied");

    const check = await checkCodeForBooking({
      code: input.code,
      email: input.email,
      phone: input.phone,
      address: input.address,
      postalCode: input.postalCode,
      priceOre: Math.min(input.priceOre, Number(booking.price_ore) || 0),
      excludeBookingId: input.bookingId,
    });
    if (!check.ok) return check;

    const { data, error } = await db().rpc("reserve_gift_card", {
      p_booking_id: input.bookingId,
      p_card_id: check.card.id,
      p_max_ore: check.discountOre,
    });
    if (error) {
      // The unique indexes are the backstop if two calls raced past the lock.
      if (isUniqueViolation(error, "gift_card_redemptions_one_open_reservation")) return refuse("reserved");
      if (isUniqueViolation(error)) return refuse("already_applied");
      console.error("[giftcards] reserve failed", input.bookingId, shortError(error));
      return refuse("error");
    }
    const row = (data as Array<{ outcome: string; reserved_id: string | null; reserved_ore: number }> | null)?.[0];
    if (!row) return refuse("error");
    if (row.outcome !== "ok" || !row.reserved_id) return refuse(RESERVE_OUTCOMES[row.outcome] ?? "error");

    const fresh = (await getGiftCard(check.card.id)) ?? check.card;
    return {
      ok: true,
      card: fresh,
      summary: summarize(fresh),
      discountOre: Number(row.reserved_ore),
      redemptionId: row.reserved_id,
    };
  } catch (error) {
    console.error("[giftcards] reserve failed", input.bookingId, shortError(error));
    return refuse("error");
  }
}

export async function redemptionForBooking(bookingId: string): Promise<GiftCardRedemptionRecord | null> {
  const { data, error } = await db()
    .from("gift_card_redemptions")
    .select(REDEMPTION_COLUMNS)
    .eq("booking_id", bookingId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as GiftCardRedemptionRecord | null) ?? null;
}

/**
 * Releases one reservation; only the call that flips it gives the money back.
 * A row whose booking was deleted (booking_id null) has no money to restore.
 */
async function releaseRedemption(row: GiftCardRedemptionRecord): Promise<boolean> {
  if (row.booking_id) return releaseBookingMoney(row.booking_id);
  const { data, error } = await db()
    .from("gift_card_redemptions")
    .update({ status: "released", released_at: new Date().toISOString() })
    .eq("id", row.id)
    .is("booking_id", null)
    .eq("status", "reserved")
    .select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

/** release_gift_card_reservation: true when this call released a reservation. */
async function releaseBookingMoney(bookingId: string): Promise<boolean> {
  const { data, error } = await db().rpc("release_gift_card_reservation", { p_booking_id: bookingId });
  if (error) throw new Error(error.message);
  return ((data as Array<{ released_id: string }> | null) ?? []).length > 0;
}

/**
 * Cancelled, no-show or expired: give the reserved card back and put the
 * booking back to full price, in one SQL transaction. A spent card (the job
 * was Completed) is never re-credited. Idempotent, never throws.
 */
export async function releaseReservationForBooking(bookingId: string): Promise<boolean> {
  try {
    return await releaseBookingMoney(bookingId);
  } catch (error) {
    console.error("[giftcards] release failed", bookingId, shortError(error));
    return false;
  }
}

const MOVE_ERRORS: Record<string, string> = {
  same_booking: "That is the same booking",
  booking_missing: "One of the bookings does not exist",
  target_closed: "The new booking is closed",
  target_has_code: "The new booking already has a gift card code",
  target_price_too_low: "The new booking's price is lower than the reserved discount",
};

/**
 * Moves an open reservation (and its discount) to another booking row, in one
 * SQL transaction. The admin reschedule keeps the same row, so it needs
 * nothing; this is for flows that replace a booking with a new row. The
 * target must have no code yet.
 */
export async function moveBookingReservation(
  fromBookingId: string,
  toBookingId: string
): Promise<{ ok: true; moved: boolean } | { ok: false; error: string }> {
  try {
    const { data, error } = await db().rpc("move_gift_card_reservation", {
      p_from_booking_id: fromBookingId,
      p_to_booking_id: toBookingId,
    });
    if (error) return { ok: false, error: shortError(error) };
    const row = (data as Array<{ outcome: string; moved_ore: number }> | null)?.[0];
    if (!row || row.outcome === "nothing") return { ok: true, moved: false };
    if (row.outcome === "ok") return { ok: true, moved: true };
    return { ok: false, error: MOVE_ERRORS[row.outcome] ?? "Could not move the gift card" };
  } catch (error) {
    return { ok: false, error: shortError(error) };
  }
}

// -- Spending (job Completed) -------------------------------------------------------

/**
 * Spends the booking's reservation: redemption reserved → redeemed first, then
 * the card balance down by compare-and-swap. Returns the redeemed row (also
 * when it was already redeemed before, so follow-up steps can be retried).
 */
export async function spendBookingReservation(
  bookingId: string
): Promise<{ redemption: GiftCardRedemptionRecord; spentNow: boolean } | null> {
  const row = await redemptionForBooking(bookingId);
  if (!row || row.status === "released") return null;
  if (row.status === "redeemed") return { redemption: row, spentNow: false };

  // One transaction in the database (migration 202612080001): the redemption
  // flips reserved → redeemed and the balance drops together, so a crash can
  // never leave a card with more value than it has. Only the call that flips
  // it gets spentNow = true.
  const { data, error } = await db().rpc("spend_gift_card_redemption", {
    p_booking_id: bookingId,
  });
  if (error) throw new Error(error.message);
  const result = (data as Array<{ redemption_id: string; spent_now: boolean }> | null)?.[0];
  if (!result) return null;
  const redeemed = await redemptionForBooking(bookingId);
  if (!redeemed || redeemed.status !== "redeemed") return null;
  return { redemption: redeemed, spentNow: result.spent_now };
}
