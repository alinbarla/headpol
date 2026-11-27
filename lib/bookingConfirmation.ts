import "server-only";

import { fromDbTime } from "@/lib/booking";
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
  amountOre: number;
  serviceId: string;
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
