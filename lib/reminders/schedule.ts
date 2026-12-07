/**
 * When to send the one reminder email for a booking. Pure rule: no database,
 * no mail, no imports (so `node --test` can run it and the cron can share it).
 *
 * Rule (owner, 2026-12-07: "many bookings are made same day"):
 *  - lead time = start - base, base = the later of created_at and rescheduled_at
 *  - lead time > 5 h  -> send at start - 5 h; if that moment falls in quiet
 *    hours (21:00-07:00 Stockholm) send at 20:00 the evening before instead
 *  - otherwise        -> send at start - 1 h
 *  - never less than 1 h after the booking was made: fall back from the 5 h
 *    mark to the 1 h mark, then to no reminder
 *  - none if the start is less than 15 min away or the status is not
 *    pending/confirmed
 *  - a send that is due but overdue by more than REMINDER_OVERDUE_GRACE_MS
 *    (cron downtime) waits for 07:00 when now is in quiet hours; if the start
 *    is under 15 min away by then, no reminder
 *
 * The Stockholm conversion is local to this file on purpose (lib/time.ts is
 * not importable from a plain `node --test` run without file extensions).
 */

const TIME_ZONE = "Europe/Stockholm";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const REMINDER_LONG_LEAD_MS = 5 * HOUR;
export const REMINDER_SHORT_LEAD_MS = 1 * HOUR;
/** Minimum gap between "booked" and the reminder. */
export const REMINDER_MIN_AFTER_BOOKING_MS = 1 * HOUR;
/** No reminder when the start is closer than this. */
export const REMINDER_MIN_BEFORE_START_MS = 15 * MINUTE;
/** Quiet hours in Stockholm minutes of the day: [21:00, 24:00) and [00:00, 07:00). */
export const QUIET_FROM_MINUTE = 21 * 60;
export const QUIET_UNTIL_MINUTE = 7 * 60;
/** Local time the reminder moves to when the 5 h mark is in quiet hours. */
export const QUIET_FALLBACK_TIME = "20:00";
/** Local time an overdue send waits for when now is in quiet hours. */
export const QUIET_END_TIME = "07:00";
/** A send later than this after its planned time counts as overdue (cron downtime). */
export const REMINDER_OVERDUE_GRACE_MS = 30 * MINUTE;
/**
 * Upper bound (ms) between a planned send time and the booking start. The
 * longest case is 20:00 the evening before a start at 11:59, which is 16 h 59
 * min on the October clock change. The cron uses it to pick candidates.
 */
export const REMINDER_MAX_LOOKAHEAD_MS = 18 * HOUR;

export const SENDABLE_STATUSES = ["pending", "confirmed"] as const;

export type ReminderKind = "5h" | "1h" | "evening_before";

export type ReminderSkipReason =
  | "invalid_input"
  | "status"
  | "start_too_close"
  | "no_room_after_booking";

export type ReminderInput = {
  /** Stockholm calendar date of the start, YYYY-MM-DD. */
  startDate: string;
  /** Stockholm wall time of the start, HH:MM (or HH:MM:SS). */
  startTime: string;
  /** When the booking was made (bookings.created_at). */
  createdAt: Date | string;
  /** When an admin last moved the booking (bookings.rescheduled_at), if ever. */
  rescheduledAt?: Date | string | null;
  status: string;
  now: Date | string;
};

export type ReminderPlan =
  | { sendAt: Date; due: boolean; kind: ReminderKind; reason: null }
  | { sendAt: null; due: false; kind: null; reason: ReminderSkipReason };

function skip(reason: ReminderSkipReason): ReminderPlan {
  return { sendAt: null, due: false, kind: null, reason };
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function wallParts(instantMs: number) {
  const parts = partsFormatter.formatToParts(new Date(instantMs));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") % 24,
    minute: get("minute"),
    second: get("second"),
  };
}

/** Minutes since local midnight in Stockholm at an instant. */
function stockholmMinuteOfDay(instantMs: number): number {
  const p = wallParts(instantMs);
  return p.hour * 60 + p.minute;
}

function addDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return `${anchor.getUTCFullYear()}-${String(anchor.getUTCMonth() + 1).padStart(2, "0")}-${String(
    anchor.getUTCDate()
  ).padStart(2, "0")}`;
}

function stockholmDateOf(instantMs: number): string {
  const p = wallParts(instantMs);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/**
 * Stockholm wall time to an instant. Tries both possible offsets and keeps the
 * one whose wall clock reads the requested time, so the hours around a clock
 * change are exact.
 * A time that does not exist (spring skip) lands an hour later; an ambiguous
 * one (autumn repeat) resolves to the first occurrence.
 */
export function stockholmWallToInstant(dateKey: string, time: string): Date | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  const timeMatch = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(time);
  if (!dateMatch || !timeMatch) return null;

  const [year, month, day] = [dateMatch[1], dateMatch[2], dateMatch[3]].map(Number);
  const [hour, minute] = [timeMatch[1], timeMatch[2]].map(Number);
  if (hour > 23 || minute > 59 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const naive = Date.UTC(year, month - 1, day, hour, minute, 0);
  // Candidates for the two possible offsets (+2 h, +1 h); keep the ones whose
  // wall clock reads the requested time. Two match in the repeated autumn hour
  // (take the first), none in the skipped spring hour (take the later guess).
  const candidates = [naive - 2 * HOUR, naive - 1 * HOUR];
  const matches = candidates.filter((ms) => {
    const p = wallParts(ms);
    return p.day === day && p.hour === hour && p.minute === minute;
  });
  if (matches.length > 0) return new Date(Math.min(...matches));
  return new Date(Math.max(...candidates));
}

function isQuiet(instantMs: number): boolean {
  const minute = stockholmMinuteOfDay(instantMs);
  return minute >= QUIET_FROM_MINUTE || minute < QUIET_UNTIL_MINUTE;
}

/** 20:00 the evening before a quiet moment (same day if it is 21:00 or later). */
function eveningBefore(quietMs: number): Date | null {
  const date = stockholmDateOf(quietMs);
  const evening =
    stockholmMinuteOfDay(quietMs) >= QUIET_FROM_MINUTE ? date : addDays(date, -1);
  return stockholmWallToInstant(evening, QUIET_FALLBACK_TIME);
}

export function planReminder(input: ReminderInput): ReminderPlan {
  if (!(SENDABLE_STATUSES as readonly string[]).includes(input.status)) {
    return skip("status");
  }

  const start = stockholmWallToInstant(input.startDate, input.startTime);
  const createdOnly = toDate(input.createdAt).getTime();
  const rescheduled = input.rescheduledAt ? toDate(input.rescheduledAt).getTime() : NaN;
  const created = Number.isNaN(rescheduled) ? createdOnly : Math.max(createdOnly, rescheduled);
  const now = toDate(input.now).getTime();
  if (!start || Number.isNaN(createdOnly) || Number.isNaN(now)) return skip("invalid_input");

  const startMs = start.getTime();
  if (startMs - now < REMINDER_MIN_BEFORE_START_MS) return skip("start_too_close");

  const earliest = created + REMINDER_MIN_AFTER_BOOKING_MS;
  const lead = startMs - created;

  const done = (sendAtMs: number, kind: ReminderKind): ReminderPlan => {
    const overdue = now - sendAtMs > REMINDER_OVERDUE_GRACE_MS;
    if (overdue && isQuiet(now)) {
      // Late after downtime and it is night: wait for 07:00 (skip if too close).
      const date = stockholmDateOf(now);
      const morning = stockholmWallToInstant(
        stockholmMinuteOfDay(now) >= QUIET_UNTIL_MINUTE ? addDays(date, 1) : date,
        QUIET_END_TIME
      );
      if (!morning) return skip("invalid_input");
      if (startMs - morning.getTime() < REMINDER_MIN_BEFORE_START_MS) {
        return skip("start_too_close");
      }
      return { sendAt: morning, due: false, kind, reason: null };
    }
    return { sendAt: new Date(sendAtMs), due: now >= sendAtMs, kind, reason: null };
  };

  if (lead > REMINDER_LONG_LEAD_MS) {
    const mark = startMs - REMINDER_LONG_LEAD_MS;
    if (!isQuiet(mark)) {
      if (mark >= earliest) return done(mark, "5h");
    } else {
      const evening = eveningBefore(mark);
      if (evening && evening.getTime() >= earliest) {
        return done(evening.getTime(), "evening_before");
      }
    }
    // The 5 h mark would sit on top of the confirmation: use the 1 h mark.
  }

  const hourMark = startMs - REMINDER_SHORT_LEAD_MS;
  if (hourMark >= earliest) return done(hourMark, "1h");
  return skip("no_room_after_booking");
}
