import "server-only";

import type { BookingStatus } from "@/lib/supabase/server";
import {
  handleBookingCompleted,
  releaseBookingReservation,
} from "@/lib/giftcards/lifecycle";

const RELEASING: BookingStatus[] = ["cancelled", "no_show", "expired"];

/**
 * The one place that reacts to a booking changing status (gift cards today).
 * Call it after the new status is saved, with the status it had before.
 * Never throws: side effects must not undo or fail the status change.
 *
 * Completion runs every time the status is set to Completed, also when it
 * already was (every step is idempotent, see lib/giftcards/lifecycle.ts), so
 * saving Completed again retries a step that failed. A re-save never
 * backfills cards for jobs dated before gift cards went live. The hourly
 * reconcile pass (cron/chat) catches anything this hook misses.
 */
export async function onBookingStatusChanged(
  bookingId: string,
  previous: BookingStatus | null,
  next: BookingStatus
): Promise<void> {
  try {
    if (next === "completed") {
      await handleBookingCompleted(bookingId, { rerun: previous === "completed" });
    } else if (RELEASING.includes(next)) {
      await releaseBookingReservation(bookingId);
    }
  } catch (error) {
    console.error("Booking status side effects failed", bookingId, next, error);
  }
}
