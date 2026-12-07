import "server-only";

import { fromDbTime } from "@/lib/booking";
import { maskGiftCardCode } from "@/lib/giftcards/code";
import { getGiftCard, redemptionForBooking } from "@/lib/giftcards/engine";
import { getProduct } from "@/lib/products";
import {
  getSupabaseAdminClient,
  withSupabaseTimeout,
} from "@/lib/supabase/server";

export type BookingConfirmation = {
  paid: boolean;
  /** Booked without upfront payment; the customer pays after the job. */
  payLater: boolean;
  /** Full booking UUID. */
  id: string;
  /** Short, human-readable prefix of the booking id. */
  reference: string;
  /** `YYYY-MM-DD`, Stockholm local. */
  date: string;
  /** `HH:MM`, Stockholm local. */
  time: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  /** What the customer pays after the job (already minus any gift card). */
  amountOre: number;
  serviceId: string;
  /** What a gift card takes off this booking (öre); 0 without one. */
  discountOre: number;
  /** The "Lediga tider" slot deal on this booking (öre); 0 without one. */
  slotDiscountOre: number;
  /** The booked service's catalog price (öre): what the gift card came off. */
  productPriceOre: number;
  /**
   * The code reserved on (or used for) this booking, masked to its last four
   * characters ("SP-••••-2345"): the page is reachable by link, so the
   * usable code never reaches the browser.
   */
  giftCode: string | null;
};

type BookingRow = {
  id: string;
  booking_date: string;
  booking_time: string;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  customer_address: string | null;
  payment_status: string;
  price_ore: number;
  discount_ore: number | null;
  slot_discount_ore?: number | null;
  service_id: string | null;
};

const COLUMNS =
  "id, booking_date, booking_time, customer_name, customer_email, customer_phone, customer_address, payment_status, price_ore, discount_ore, service_id";

const BOOKING_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Resolves a pay-after-the-job web booking by its id. The UUID is random and
 * only ever handed to the customer who made the booking.
 */
export async function getConfirmationByBooking(
  bookingId: string
): Promise<BookingConfirmation | null> {
  if (!BOOKING_ID.test(bookingId)) return null;

  try {
    const supabase = getSupabaseAdminClient();
    const select = (columns: string) =>
      withSupabaseTimeout(
        supabase
          .from("bookings")
          .select(columns)
          .eq("id", bookingId)
          .eq("source", "web")
          .in("status", ["confirmed", "completed"])
          .maybeSingle()
      );

    let { data, error } = await select(`${COLUMNS}, slot_discount_ore`);
    if (error && (error.code === "42703" || error.code === "PGRST204")) {
      // Migration 202612080103 not applied yet: show the page without the deal.
      ({ data, error } = await select(COLUMNS));
    }
    if (error) console.error("[booking] confirmation query failed", error.message);

    if (!data) return null;
    const row = data as unknown as BookingRow;
    const paid = row.payment_status === "paid";
    const discountOre = Math.max(0, Number(row.discount_ore) || 0);
    const giftCode = discountOre > 0 ? await giftCodeFor(row.id) : null;

    return {
      paid,
      payLater: !paid,
      id: row.id,
      reference: row.id.slice(0, 8).toUpperCase(),
      date: row.booking_date,
      time: fromDbTime(row.booking_time),
      name: row.customer_name ?? "",
      email: row.customer_email ?? "",
      phone: row.customer_phone ?? "",
      address: row.customer_address ?? "",
      amountOre: row.price_ore,
      serviceId: row.service_id ?? "polering",
      discountOre,
      slotDiscountOre: Math.max(0, Number(row.slot_discount_ore) || 0),
      productPriceOre: getProduct(row.service_id).priceOre,
      giftCode,
    };
  } catch (error) {
    console.error("[booking] could not resolve booking confirmation", error);
    return null;
  }
}

/** The code behind a booking's discount, masked. Nothing about its owner. */
async function giftCodeFor(bookingId: string): Promise<string | null> {
  try {
    const redemption = await redemptionForBooking(bookingId);
    if (!redemption || redemption.status === "released") return null;
    const card = await getGiftCard(redemption.gift_card_id);
    return card ? maskGiftCardCode(card.code) : null;
  } catch {
    return null;
  }
}
