/**
 * Gift card rows (supabase/migrations/202612080001_sales_tools.sql). Pure
 * types: safe to import from client components and from scripts.
 */

export type GiftCardKind = "giveaway" | "paid" | "reward";
export type GiftCardStatus = "pending" | "active" | "used" | "cancelled";
export type GiftCardCreatedBy = "system" | "admin" | "request";
export type RedemptionStatus = "reserved" | "redeemed" | "released";

export type GiftCardRecord = {
  id: string;
  code: string;
  kind: GiftCardKind;
  status: GiftCardStatus;
  value_ore: number;
  balance_ore: number;
  source_booking_id: string | null;
  parent_card_id: string | null;
  owner_name: string | null;
  owner_email: string | null;
  owner_phone: string | null;
  recipient_name: string | null;
  message: string | null;
  new_customers_only: boolean;
  created_by: GiftCardCreatedBy;
  issued_at: string | null;
  expires_at: string | null;
  email_sent_at: string | null;
  email_error: string | null;
  cancelled_at: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
};

export type GiftCardRedemptionRecord = {
  id: string;
  gift_card_id: string;
  /** Null when the booking was deleted (the spend history is kept). */
  booking_id: string | null;
  amount_ore: number;
  status: RedemptionStatus;
  created_at: string;
  redeemed_at: string | null;
  released_at: string | null;
};

export const GIFT_CARD_COLUMNS =
  "id, code, kind, status, value_ore, balance_ore, source_booking_id, parent_card_id, owner_name, owner_email, owner_phone, recipient_name, message, new_customers_only, created_by, issued_at, expires_at, email_sent_at, email_error, cancelled_at, note, created_at, updated_at";

export const REDEMPTION_COLUMNS =
  "id, gift_card_id, booking_id, amount_ore, status, created_at, redeemed_at, released_at";

/** Paid cards: any value from 100 to 20 000 kr. */
export const PAID_MIN_ORE = 10_000;
export const PAID_MAX_ORE = 2_000_000;

/** Column limits from the migration's check constraints. */
export const LIMITS = {
  name: 120,
  email: 200,
  phone: 40,
  message: 300,
  note: 500,
  emailError: 500,
} as const;
