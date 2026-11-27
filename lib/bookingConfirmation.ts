import "server-only";

import { fromDbTime } from "@/lib/booking";
import { settlePaidCheckoutSession } from "@/lib/settleStripePayment";
import { isCheckoutSessionPaid } from "@/lib/stripe";
import {
  getSupabaseAdminClient,
  withSupabaseTimeout,
} from "@/lib/supabase/server";

/**
 * The confirmation page is reachable to whoever holds the Checkout Session id,
 * which is the only thing tying a visitor to someone else's contact details.
 * Rejecting anything that is not shaped like one keeps arbitrary strings from
 * reaching the database at all.
 */
const SESSION_ID = /^cs_[A-Za-z0-9_-]{8,250}$/;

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
  amountOre: number;
  serviceId: string;
};

type PaymentRow = {
  booking_id: string;
  amount_ore: number;
  status: string;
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
  service_id: string | null;
};

/**
 * Resolves the booking behind a Stripe Checkout Session. If Stripe already
 * captured the money but the webhook has not landed, settle the booking here
 * so admin and the customer see the same paid state.
 */
export async function getConfirmationBySession(
  sessionId: string
): Promise<BookingConfirmation | null> {
  if (!SESSION_ID.test(sessionId)) return null;

  try {
    await settlePaidCheckoutSession(sessionId);
    const supabase = getSupabaseAdminClient();

    const { data: payment } = await withSupabaseTimeout(
      supabase
        .from("payments")
        .select("booking_id, amount_ore, status")
        .eq("stripe_checkout_session_id", sessionId)
        .maybeSingle()
    );

    if (!payment) return null;
    const paymentRow = payment as PaymentRow;

    const { data: booking } = await withSupabaseTimeout(
      supabase
        .from("bookings")
        .select(
          "id, booking_date, booking_time, customer_name, customer_email, customer_phone, customer_address, payment_status, price_ore, service_id"
        )
        .eq("id", paymentRow.booking_id)
        .maybeSingle()
    );

    if (!booking) return null;
    const bookingRow = booking as BookingRow;

    const settled =
      bookingRow.payment_status === "paid" || paymentRow.status === "paid";

    return {
      paid: settled || (await isCheckoutSessionPaid(sessionId)),
      payLater: false,
      id: bookingRow.id,
      reference: bookingRow.id.slice(0, 8).toUpperCase(),
      date: bookingRow.booking_date,
      time: fromDbTime(bookingRow.booking_time),
      name: bookingRow.customer_name ?? "",
      email: bookingRow.customer_email ?? "",
      phone: bookingRow.customer_phone ?? "",
      address: bookingRow.customer_address ?? "",
      amountOre: paymentRow.amount_ore || bookingRow.price_ore,
      serviceId: bookingRow.service_id ?? "polering",
    };
  } catch (error) {
    // A missing service role key or a slow database must not turn a completed
    // payment into an error page; the caller falls back to "contact us".
    console.error("[booking] could not resolve confirmation", error);
    return null;
  }
}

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
    const { data } = await withSupabaseTimeout(
      supabase
        .from("bookings")
        .select(
          "id, booking_date, booking_time, customer_name, customer_email, customer_phone, customer_address, payment_status, price_ore, service_id"
        )
        .eq("id", bookingId)
        .eq("source", "web")
        .in("status", ["confirmed", "completed"])
        .maybeSingle()
    );

    if (!data) return null;
    const row = data as BookingRow;
    const paid = row.payment_status === "paid";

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
    };
  } catch (error) {
    console.error("[booking] could not resolve booking confirmation", error);
    return null;
  }
}
