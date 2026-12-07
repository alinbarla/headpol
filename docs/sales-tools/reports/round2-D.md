# Round 2, agent D: reminders by email (5 h / 1 h)

## Files

Created
- `lib/reminders/schedule.ts`: pure rule `planReminder()` plus `stockholmWallToInstant()`. No imports at all.
- `lib/reminders/schedule.test.ts`: 56 `node --test` table tests.

Changed
- `app/api/cron/reminders/route.ts`: rewritten (every-10-minute run, claim-then-send).
- `vercel.json`: reminders cron `0 16 * * *` -> `*/10 * * * *` (the day-before run is gone).
- `lib/bookingNotify.ts`: `notifyReminder` rewritten, new `reminderWhenPhrase`, imports `addDaysToDateKey`/`stockholmDateKey` from `@/lib/time`. `notifyReminder` now returns `Promise<boolean>`.
- `app/admin/actions.ts`: `rescheduleBooking` update also sets `reminder_sent_at: null`.

No migration (see decisions). `lib/bookingLifecycle.ts` untouched.

## The rule

Lead time = start - created_at. Times are Stockholm; the 5 h / 1 h / 1 h-after-booking maths is on real elapsed time, not wall clock.

1. Status not pending/confirmed: none. Start less than 15 min away (exactly 15 min is still OK): none.
2. Lead > 5 h: 5 h mark = start - 5 h. If it is 21:00-06:59 Stockholm, send 20:00 the evening before instead (at or after 21:00 that is 20:00 the same date; before 07:00 it is 20:00 the previous date).
3. That time must be at least 1 h after created_at; if not, fall back to the 1 h mark.
4. Lead <= 5 h (exactly 5 h included): 1 h mark = start - 1 h, which also must be at least 1 h after created_at; if not, no reminder.
5. `due` = now >= sendAt (and start at least 15 min away). A late cron tick still sends.

Worked examples (winter, UTC+1)
- Booked Dec 8, start Dec 10 14:00: send Dec 10 09:00 (5 h).
- Booked Dec 10 08:00 for 14:00 (6 h): 09:00 (5 h mark is exactly 1 h after booking, allowed).
- Booked 09:01 for 14:00 (4 h 59): 13:00 (1 h).
- Booked 09:00 for 14:00 (exactly 5 h): 13:00 (1 h).
- Booked 08:01 for 14:00 (5 h 59): 5 h mark is 59 min after booking, so 13:00 (1 h).
- Booked 12:01 for 14:00 (1 h 59): none. Booked 12:00 (2 h): 13:00.
- Start 08:00, booked days ahead: 5 h mark 03:00 is quiet, so 20:00 the evening before. Start 12:00: 07:00 is allowed, send 07:00. Start 11:59: 06:59 quiet, so evening before.
- Booked 19:30 for 08:00 next day: 20:00 would be under 1 h after booking, so 07:00 (1 h). Booked 19:00: 20:00 works.
- Start 03:00 (just after midnight): 5 h mark 22:00 the day before is quiet, send 20:00 that same evening.
- DST: start 2026-03-29 10:00 (CEST): 5 h mark 04:00 is quiet, send 2026-03-28 20:00 CET. Start 2026-03-30 07:00: send 2026-03-29 20:00 CEST (18:00 UTC). Start 2026-10-25 08:00 CET: send 2026-10-24 20:00 CEST (18:00 UTC). Same for 2027-03-28 and 2027-10-31.

## Test output

`node --test lib/reminders/schedule.test.ts`
```
ℹ tests 56
ℹ suites 10
ℹ pass 56
ℹ fail 0
```
Suites: over 5 h, under 5 h, exactly 5 h and neighbours (5 h 01, 5 h 59, 6 h), fallback chain (2 h, 1 h 59, 30 min, created after start), quiet hours (boundaries 06:59/07:00, 20:59/21:00, 19:30 and 19:00 and 22:00 bookings, 1 h branch ignores quiet hours), start just after midnight, clock changes (the four change moments verified with Intl, wall-to-instant round trips including the skipped 02:30 and the repeated 02:30, and 9 send-time cases across 2026 and 2027), under 15 min (14, 1, 0, past, exactly 15), due now (1 s before, exactly, late tick, Date objects), status (cancelled, no_show, completed, expired, empty, unknown refused; pending, confirmed accepted), malformed input. Expected values are literal UTC strings.

`npx tsc --noEmit --incremental false`: no errors in my files (the test file uses `// @ts-expect-error` on the `./schedule.ts` import because tsconfig has no `allowImportingTsExtensions` and Node needs the extension). `npx eslint` on `lib/reminders`, the cron route and `lib/bookingNotify.ts`: clean. `app/admin/actions.ts` has two older unused-variable warnings (lines ~614, not mine).

## Cron behaviour (`/api/cron/reminders`)

- Auth: `isAuthorizedCron` kept.
- Candidates: status pending/confirmed, `reminder_sent_at` null, email present, `booking_date` in (today, tomorrow) in Stockholm. Date based, not a 16 h window: the longest send-to-start gap is 16 h 59 min (20:00 evening before, start 11:59, October change; asserted in a test), so a flat 16 h window would miss it. Two dates always cover it.
- The pure rule decides which are due.
- Claim first: `update reminder_sent_at = now` where id, booking_date, booking_time unchanged, status pending/confirmed and `reminder_sent_at` is null, `.select("id")`. Send only when a row came back. So two overlapping runs or a timeout cannot double-send, and a booking moved/cancelled in between is skipped.
- If the mail fails (`notifyReminder` returns false or throws) the claim is released (only our own timestamp) and the next run retries, until the start is under 15 min away.
- Response: `{ candidates, due, sent, failed }`. Nothing was sent or run in this task.

## Reschedule paths

Searched `app/`, `lib/`, `components/` for `booking_time` / `booking_date` writes and `rescheduled_from_id`. There is exactly one: admin `rescheduleBooking` in `app/admin/actions.ts` (used by the reschedule form and the calendar drag-and-drop). It now clears `reminder_sent_at`. There is no customer self-service reschedule or cancel route today, so the email tells the customer to call or reply. `app/api/bookings/route.ts` only inserts new rows (owned by C, no change needed); `app/api/smootherly/bookings/route.ts` inserts too.

## Wording (`notifyReminder`)

- Relative day computed at send time from Stockholm dates: sv "idag kl 14:00" / "i morgon kl 08:00", en "today at 14:00" / "tomorrow at 08:00". Further out (e.g. a very late or early run) it falls back to the formatted date, so it can never say "tomorrow" wrongly.
- Subject: `Påminnelse: din tid idag kl 14:00 — <brand>` / `Reminder: your appointment today at 14:00 — <brand>`.
- Body: greeting, when, service name, address, "keep the car accessible outside", "need to move or cancel? call <phone> or reply". No review request, no marketing, no price.

## Decisions

1. **Lead time is start - created_at, exactly as the lead's rule.** No new column for rescheduled bookings (see risks).
2. **No migration.** Bookings is a small table and `bookings_active_slot_unique (booking_date, booking_time)` already serves the date filter; a partial index is not needed. So `202612080104_reminders.sql` was not created and nothing needs applying for D.
3. **Quiet hours only apply to the 5 h branch**, as the rule is written. A 1 h reminder for a 07:30 start goes out at 06:30. 21:00 is quiet, 07:00 is allowed.
4. **Exactly 5 h counts as "not more than 5 h"** and gets the 1 h mark.
5. **Stockholm conversion is duplicated inside `schedule.ts`** instead of using `lib/time.ts`, because the pure module must run under plain `node --test` with no imports. The version here tries both possible offsets and keeps the one that round-trips; `lib/time.ts` `stockholmDateTimeToInstant` reads the offset at the naive value, which can be an hour off in the hour after a clock change. Not touched (not mine).
6. **Claim-then-send, release on failure**, instead of send-then-mark. The old route could double-send if a timeout hit between send and mark; the new one can at worst skip a reminder if the process dies between claim and send (no duplicate).
7. **`notifyReminder` returns boolean** (was void). It had one caller, the cron.
8. **Gmail send limit:** one email per due booking per run, no batching; volume is a handful per day.

## Requests for the lead

- None required in files I do not own. Deploying this removes the 16:00 UTC run: the next deploy replaces the cron schedule automatically from `vercel.json`.
- Optional, in `lib/time.ts` (not mine): `stockholmDateTimeToInstant` is wrong for wall times in the hour after a clock change (single-pass offset). The booking flows only use slot times between normal hours, so it is not hit in practice.
- Optional, if the owner later wants a self-service "move or cancel" link in the reminder: it needs a signed-token customer route; today no such route exists.

## Known risks

- **Bookings that already got the old day-before email** have `reminder_sent_at` set, so they get no new reminder. This affects only bookings whose 16:00 UTC run already happened (i.e. today's bookings for tomorrow; at deploy time that is at most the next day's slots). Bookings with `reminder_sent_at` null get the new rule from the first run after deploy.
- **Reschedule uses the original created_at.** A booking made days ago and moved by the admin to a time a few hours from now has a long lead time, so its 5 h mark can already be in the past: the next cron run (within 10 min) sends the reminder, right after the "moved" email, unless the start is under 15 min away (then none). A move from long ago to less than 2 h ahead behaves the same. If this matters, add a `rescheduled_at` column and use it as the basis (needs a migration and a change in `rescheduleBooking`); not done to keep the lead's rule exact and avoid a schema dependency.
- **Cron must be running every 10 minutes.** If Vercel skips ticks, the reminder is late (a late tick still sends, up to 15 min before start). `maxDuration` is 60 s: enough for a few emails; each booking is claimed individually so a timeout loses nothing.
- **Bookings made via admin** with an email and status confirmed also get reminders; phone-only bookings (no email) get none.
- Spring clock change: a start time that does not exist (02:00-02:59 on the change day) is mapped to the later hour; slots are never offered then.
