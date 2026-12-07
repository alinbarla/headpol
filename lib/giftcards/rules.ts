/**
 * The gift card rules as pure functions (no database), so they can be tested
 * on their own and shared by the engine, the admin and the website.
 * docs/sales-tools/PLAN.md → "Gift cards" is the source of these rules.
 */

import type { GiftCardKind, GiftCardRecord } from "./types";

/** Why a code cannot be used. Machine-readable: log it, never show it to a visitor. */
export type CodeRefusal =
  | "format"
  | "not_found"
  | "not_active"
  | "expired"
  | "used"
  | "not_first_time"
  | "own_card"
  | "reserved"
  /** Giveaway: the same person already holds another giveaway code on an open booking. */
  | "giveaway_held"
  | "nothing_to_discount"
  /** The booking already has another code (one code per booking). */
  | "already_applied"
  | "error";

/** English explanations for the admin (who may see the real reason). */
export const REFUSAL_LABELS_EN: Record<CodeRefusal, string> = {
  format: "That is not a gift card code (SP-XXXX-XXXX)",
  not_found: "No card with that code",
  not_active: "The card is not active (pending or cancelled)",
  expired: "The card has expired",
  used: "The card has no balance left",
  not_first_time: "Giveaway cards are for first-time customers only",
  own_card: "The giver can't use their own giveaway card",
  reserved: "The card is already reserved on another open booking",
  giveaway_held: "This customer already has another giveaway card on an open booking",
  nothing_to_discount: "Nothing to take off (price is 0)",
  already_applied: "This booking already has a gift card code",
  error: "Could not check the code (database error)",
};

const PHONE_DISPLAY = "076-344 11 68";

/**
 * Visitor-facing Swedish text. Every refusal that would reveal something about
 * a real card (exists, expired, used, reserved, giver, returning customer)
 * gets the same sentence, so codes cannot be enumerated or probed.
 */
export const CODE_MESSAGES = {
  uniform: `Koden kan inte användas för den här bokningen. Kontrollera att den är rätt skriven. Ge bort-kort gäller bara för nya kunder. Frågor? Ring ${PHONE_DISPLAY}.`,
  format: "Koden ska se ut så här: SP-XXXX-XXXX.",
  error: `Vi kunde inte kontrollera koden just nu. Försök igen om en stund eller ring ${PHONE_DISPLAY}.`,
} as const;

export function visitorMessage(reason: CodeRefusal): string {
  if (reason === "format") return CODE_MESSAGES.format;
  if (reason === "error") return CODE_MESSAGES.error;
  return CODE_MESSAGES.uniform;
}

/** Lower-cased, trimmed email, or null. */
export function normalizeEmail(value: string | null | undefined): string | null {
  const email = value?.trim().toLowerCase();
  return email && email.includes("@") ? email : null;
}

/**
 * Phones are stored exactly as typed ("070-123 45 67", "+46 70 123 45 67",
 * "0046701234567"). Reduce them to the national number without the trunk 0 so
 * all three compare equal ("701234567").
 */
export function normalizePhone(value: string | null | undefined): string | null {
  let digits = (value ?? "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("46") && digits.length >= 11) digits = digits.slice(2);
  digits = digits.replace(/^0+/, "");
  return digits.length >= 6 ? digits : null;
}

export type Contact = { email?: string | null; phone?: string | null };

/**
 * Street address reduced for comparison: lower case, the postal code and
 * everything after the first comma (postal code, city) dropped, then only
 * letters and digits ("Storgatan 1 B, 123 45 Solna" → "storgatan1b").
 */
export function normalizeStreet(value: string | null | undefined): string | null {
  const street = (value ?? "").toLowerCase().split(",")[0] ?? "";
  const compact = street.replace(/(?<!\d)\d{3}\s?\d{2}(?!\d)/g, "").replace(/[^a-z0-9åäöéüæø]/g, "");
  return compact.length >= 4 ? compact : null;
}

/** Five-digit Swedish postal code from a postal code field or a whole address, or null. */
export function normalizePostalCode(value: string | null | undefined): string | null {
  const match = (value ?? "").match(/(?<!\d)(\d{3})\s?(\d{2})(?!\d)/);
  return match ? `${match[1]}${match[2]}` : null;
}

export type Place = { address?: string | null; postalCode?: string | null };

/**
 * Same household: the same street address (normalised) and the same postal
 * code. Both sides need both, so a missing address never matches.
 */
export function samePlace(a: Place, b: Place): boolean {
  const streetA = normalizeStreet(a.address);
  const streetB = normalizeStreet(b.address);
  if (!streetA || !streetB || streetA !== streetB) return false;
  const postalA = normalizePostalCode(a.postalCode) ?? normalizePostalCode(a.address);
  const postalB = normalizePostalCode(b.postalCode) ?? normalizePostalCode(b.address);
  return Boolean(postalA && postalB && postalA === postalB);
}

/** Same person when the normalised email or the normalised phone matches. */
export function samePerson(a: Contact, b: Contact): boolean {
  const emailA = normalizeEmail(a.email);
  const emailB = normalizeEmail(b.email);
  if (emailA && emailB && emailA === emailB) return true;
  const phoneA = normalizePhone(a.phone);
  const phoneB = normalizePhone(b.phone);
  return Boolean(phoneA && phoneB && phoneA === phoneB);
}

export function isExpired(expiresAt: string | null, now: Date = new Date()): boolean {
  return Boolean(expiresAt && new Date(expiresAt).getTime() < now.getTime());
}

export type CardForCheck = Pick<
  GiftCardRecord,
  | "status"
  | "kind"
  | "balance_ore"
  | "expires_at"
  | "new_customers_only"
  | "owner_email"
  | "owner_phone"
>;

export type CardEvaluation =
  | { ok: true; discountOre: number }
  | { ok: false; reason: CodeRefusal };

/**
 * Can this card take money off this booking? `returningCustomer` is whether
 * the customer has an earlier Completed booking (same email or phone);
 * `reservedElsewhere` whether the card is reserved on another open booking.
 */
export function evaluateCard(input: {
  card: CardForCheck;
  customer: Contact;
  priceOre: number;
  returningCustomer: boolean;
  reservedElsewhere: boolean;
  now?: Date;
}): CardEvaluation {
  const { card, customer } = input;
  if (card.status === "used" || (card.status === "active" && card.balance_ore <= 0)) {
    return { ok: false, reason: "used" };
  }
  if (card.status !== "active") return { ok: false, reason: "not_active" };
  if (isExpired(card.expires_at, input.now)) return { ok: false, reason: "expired" };
  if (card.kind === "giveaway" || card.new_customers_only) {
    // The giver can't use the card they were given to pass on.
    if (samePerson(customer, { email: card.owner_email, phone: card.owner_phone })) {
      return { ok: false, reason: "own_card" };
    }
    if (input.returningCustomer) return { ok: false, reason: "not_first_time" };
  }
  if (input.reservedElsewhere) return { ok: false, reason: "reserved" };
  const discountOre = Math.min(card.balance_ore, Math.max(0, Math.floor(input.priceOre)));
  if (discountOre <= 0) return { ok: false, reason: "nothing_to_discount" };
  return { ok: true, discountOre };
}

export type RewardRefusal = "disabled" | "reward_card" | "self_use" | "cap" | "no_contact";

/**
 * The giver's thank-you card when the card they gave was used on a job that
 * is now Completed. Reward cards never earn another reward; using your own
 * card earns nothing; at most `maxPerYear` rewards per giver in 365 days.
 * (One reward per used card is enforced by a unique index.)
 */
export function rewardDecision(input: {
  parentKind: GiftCardKind;
  giver: Contact;
  customer: Contact;
  rewardEnabled: boolean;
  rewardsLast365Days: number;
  maxPerYear: number;
}): { ok: true } | { ok: false; reason: RewardRefusal } {
  if (!input.rewardEnabled) return { ok: false, reason: "disabled" };
  if (input.parentKind === "reward") return { ok: false, reason: "reward_card" };
  if (!normalizeEmail(input.giver.email) && !normalizePhone(input.giver.phone)) {
    return { ok: false, reason: "no_contact" };
  }
  if (samePerson(input.giver, input.customer)) return { ok: false, reason: "self_use" };
  if (input.rewardsLast365Days >= input.maxPerYear) return { ok: false, reason: "cap" };
  return { ok: true };
}

/**
 * The giver's thank-you is worth the reward setting, but never more than the
 * friend's job actually got off (so a cheap card can't farm bigger rewards).
 */
export function rewardValueFor(rewardSettingOre: number, redeemedOre: number): number {
  return Math.max(0, Math.min(Math.round(rewardSettingOre), Math.round(redeemedOre)));
}

/** Balance after spending `amountOre`; never below 0. */
export function balanceAfterSpend(balanceOre: number, amountOre: number): number {
  return Math.max(0, balanceOre - Math.max(0, amountOre));
}

export const KIND_LABELS_SV: Record<GiftCardKind, string> = {
  giveaway: "Ge bort-kort",
  paid: "Presentkort",
  reward: "Tack-kort",
};

export const KIND_LABELS_EN: Record<GiftCardKind, string> = {
  giveaway: "Giveaway",
  paid: "Paid",
  reward: "Reward",
};

/** Text safe to store: trimmed, inner whitespace collapsed, cut to `max`, or null. */
export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : null;
}

/** Like cleanText but keeps line breaks (gift messages). */
export function cleanMessage(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text ? text.slice(0, max) : null;
}
