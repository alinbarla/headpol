import { fromDbTime } from "@/lib/booking";
import { notifyReminder } from "@/lib/bookingNotify";
import { isAuthorizedCron, unauthorized } from "@/lib/cron";
import { planReminder, SENDABLE_STATUSES } from "@/lib/reminders/schedule";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { addDaysToDateKey, stockholmDateKey } from "@/lib/time";

export const runtime = "nodejs";
export const maxDuration = 60;

type Candidate = {
  id: string;
  booking_date: string;
  booking_time: string;
  status: string;
  created_at: string;
  rescheduled_at?: string | null;
  reminder_attempts?: number | null;
  customer_name: string | null;
  customer_email: string | null;
  customer_address: string | null;
  locale: string | null;
  service_id: string | null;
};

/**
 * Reminder emails, every 10 minutes (vercel.json). One per booking: 5 h before
 * the start, or 1 h before when the booking was made less than 5 h ahead (the
 * rule lives in lib/reminders/schedule.ts and is unit tested).
 *
 * Candidates are chosen by Stockholm calendar date (today and tomorrow cover
 * every possible send, also on the 25-hour October day) and the pure rule then
 * decides which are due. Each booking is claimed (reminder_sent_at set with a
 * conditional update) before the mail goes out, so a re-run, an overlapping
 * run or a timeout can never send the same reminder twice. If the mail fails
 * the claim is released and the next run tries again, until the start is less
 * than 15 min away or MAX_FAILED_ATTEMPTS sends have failed (bookings.
 * reminder_attempts); then the claim is kept, because a failure after the mail
 * provider accepted the message would otherwise repeat the reminder.
 *
 * rescheduled_at / reminder_attempts come from migration 202612080104; when
 * they are missing the query and the claim fall back to the old columns.
 */
const MAX_FAILED_ATTEMPTS = 3;
const BASE_COLUMNS =
  "id, booking_date, booking_time, status, created_at, customer_name, customer_email, customer_address, locale, service_id";

function isMissingColumn(error: { code?: string; message: string }): boolean {
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /column .*(rescheduled_at|reminder_attempts)/i.test(error.message)
  );
}

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return unauthorized();

  const now = new Date();
  const today = stockholmDateKey(now);
  const tomorrow = addDaysToDateKey(today, 1);
  const supabase = getSupabaseAdminClient();

  const query = (columns: string) =>
    supabase
      .from("bookings")
      .select(columns)
      .in("booking_date", [today, tomorrow])
      .in("status", [...SENDABLE_STATUSES])
      .is("reminder_sent_at", null)
      .not("customer_email", "is", null);

  let hasAttemptColumns = true;
  let { data, error } = await query(`${BASE_COLUMNS}, rescheduled_at, reminder_attempts`);
  if (error && isMissingColumn(error)) {
    // Migration 0104 not applied yet.
    hasAttemptColumns = false;
    ({ data, error } = await query(BASE_COLUMNS));
  }

  if (error) {
    console.error("[cron] reminders query failed", error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }

  const candidates = (data ?? []) as unknown as Candidate[];
  let due = 0;
  let sent = 0;
  let failed = 0;

  for (const booking of candidates) {
    if (!booking.customer_email) continue;

    const plan = planReminder({
      startDate: booking.booking_date,
      startTime: fromDbTime(booking.booking_time),
      createdAt: booking.created_at,
      rescheduledAt: booking.rescheduled_at ?? null,
      status: booking.status,
      now,
    });
    if (!plan.due) continue;
    due += 1;

    // Claim first. The extra conditions mean a booking that was moved,
    // cancelled or already claimed in the meantime is left alone.
    const claimedAt = new Date().toISOString();
    const attempts = (booking.reminder_attempts ?? 0) + 1;
    const { data: claimed, error: claimError } = await supabase
      .from("bookings")
      .update(
        hasAttemptColumns
          ? { reminder_sent_at: claimedAt, reminder_attempts: attempts }
          : { reminder_sent_at: claimedAt }
      )
      .eq("id", booking.id)
      .eq("booking_date", booking.booking_date)
      .eq("booking_time", booking.booking_time)
      .in("status", [...SENDABLE_STATUSES])
      .is("reminder_sent_at", null)
      .select("id");

    if (claimError) {
      console.error("[cron] reminder claim failed", booking.id, claimError.message);
      failed += 1;
      continue;
    }
    if (!claimed || claimed.length === 0) continue;

    let delivered = false;
    try {
      delivered = await notifyReminder(
        {
          date: booking.booking_date,
          time: fromDbTime(booking.booking_time),
          name: booking.customer_name ?? "",
          email: booking.customer_email,
          locale: booking.locale ?? "sv",
          address: booking.customer_address ?? "",
          serviceId: booking.service_id,
        },
        now
      );
    } catch (sendError) {
      console.error("[cron] reminder send threw", booking.id, sendError);
    }

    if (delivered) {
      sent += 1;
      continue;
    }

    failed += 1;
    if (hasAttemptColumns && attempts >= MAX_FAILED_ATTEMPTS) {
      // Keep the claim: no more retries for this booking.
      console.error("[cron] reminder gave up after failed attempts", booking.id, attempts);
      continue;
    }

    // Give the claim back (only our own) so the next run retries.
    const { error: releaseError } = await supabase
      .from("bookings")
      .update({ reminder_sent_at: null })
      .eq("id", booking.id)
      .eq("reminder_sent_at", claimedAt);
    if (releaseError) {
      console.error("[cron] reminder release failed", booking.id, releaseError.message);
    }
  }

  return Response.json({ candidates: candidates.length, due, sent, failed });
}
