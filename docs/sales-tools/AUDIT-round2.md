# Audit, round 2 (2026-12-07)

Three ECC auditors reviewed the whole round-2 diff (agents A–D plus the lead's wiring) against
`ROADMAP.md`: `ecc:code-reviewer` (correctness), `ecc:security-reviewer`, `ecc:database-reviewer`.
Lead checks: `tsc` clean, `next build` passes, 120/120 `node --test` tests pass.

## Verdicts

| Auditor | Verdict | Critical / High |
|---|---|---|
| Code correctness | FIX FIRST (small) | 0 / 0, 4 medium |
| Security | SHIP | 0 / 0, 5 low |
| Database | Safe to apply (order 0101 → 0102 → 0103) | 0 / 0, 3 low |

Checked and correct (highlights): the slot deal is server-only, it runs catalog → deal → gift card
(floored at 0) and its own column is shown everywhere; the PPF add-on is +1700 kr from the catalog;
the photo flow checks ownership, uses magic bytes, a private bucket and an admin-only route with
CSP sandbox and nosniff, never shows the AI the image, and deletes on chat delete and prune; the
business `source` is set server-side and output is escaped everywhere; every besiktning claim
matches TSFS 2017:54; there are no response-time promises.

## Fix list (fix agent)

| # | Severity | Where | Problem | Fix |
|---|---|---|---|---|
| F1 | Medium | `lib/reminders/schedule.ts`, `app/admin/actions.ts`, cron | A reschedule clears `reminder_sent_at`, but lead time is still counted from `created_at`, so a booking rescheduled at 22:30 to 08:00 gets a reminder right away at night. A send that is overdue after cron downtime ignores quiet hours. | Add `bookings.rescheduled_at`, set on reschedule, and use the later of `created_at` and `rescheduled_at` as the base. When a send is due but now is in quiet hours (21:00–07:00), wait until 07:00 (skip if the start is under 15 min away by then). Add tests. |
| F2 | Medium | `app/api/cron/reminders/route.ts` | A mail failure releases the claim and retries every 10 min with no cap. An ambiguous failure after Gmail accepted the mail means repeated reminders. | `bookings.reminder_attempts int not null default 0`. Count every attempt; after 3 failures keep the claim and log. |
| F3 | Medium | `lib/bookingConfirmation.ts`, `app/api/bookings/route.ts` | If the deploy lands before migration 0103, the confirmation page is empty and deal bookings fail. | The lead applies the migrations before the push (done in the checklist). Also add a fallback select without `slot_discount_ore` when the column is missing. |
| F4 | Low | `lib/bookingNotify.ts:~166` | Logs the whole SMTP error (recipient emails). The 10-min cron makes this noisier. | Log the message only, with emails redacted, plus context. |
| F5 | Low | `app/api/bookings/route.ts` (~503) | Returns the DB `error.message` to the visitor. | Generic message to the client, real one in the log. |
| F6 | Low | `app/api/chat/photo/route.ts`, `lib/chat/flow.ts`, `app/api/callback/business/route.ts` | The rate gate runs after body parsing; a null IP skips the per-IP limit; a missing `Content-Length` passes; the business route reads the body before checking its size. | Gate first; a missing IP shares one bucket; reject a missing or too-big `Content-Length` before parsing. |
| F7 | Low | migrations 0102 / 0103 | `set lock_timeout` is session-wide in the SQL editor; 0102 lacks `notify pgrst`; the constraint swap is not atomic. | Wrap each in `begin; set local lock_timeout = '5s'; … commit;` and add `notify pgrst, 'reload schema';` to 0102. Put the F1/F2 columns in `202612080104_reminders.sql` the same way. |
| F8 | Nit | `app/admin/settings/page.tsx` | Stray blank lines around the new card. | Tidy. |

## Accepted risks (no change)

- **Slot deal race:** two bookings on the same empty day at the same moment can both get the deal. That costs at most one extra 100 kr and needs exact timing; the daily cap bounds it.
- **Deal at midnight:** a "−100 kr" seen at 23:59 can vanish after midnight. The server decides, and the confirmation shows the truth.
- **Photo cap race:** the 10-photo cap per chat is not atomic. It is bounded by 6 uploads an hour per visitor.
- **EXIF:** it is stripped only by the site's own flow. A direct API caller can upload their own metadata, which only harms their own privacy, and it is served sandboxed. A server re-encode (`sharp`) could come later.
- **Business form:** a known phone number can block a second business request within 30 minutes. The first request is still in the inbox.
- **First live checks:** the first live photo upload and delete, and the first business request, need one check by the owner.

## Fix agent results

Checks: `tsc --noEmit --incremental false` clean; eslint on all changed files: 0 errors (2 old unused-var warnings in actions.ts); `node --test` schedule + slotDeals + photo + business: 133/133 pass. No server, build, commit or migration was run.

- **F1.** `lib/reminders/schedule.ts`: new optional `rescheduledAt` input, base = max(created_at, rescheduled_at) (a bad value falls back to created_at); `done()` defers an overdue send (more than 30 min late, `REMINDER_OVERDUE_GRACE_MS`) that falls in quiet hours to the next 07:00, or skips with `start_too_close` if the start is under 15 min away by then. `app/admin/actions.ts` (reschedule): sets `rescheduled_at` and `reminder_attempts: 0`, retries without them on a missing column. Cron selects and passes `rescheduled_at`. Checked with 13 new table tests in `schedule.test.ts`. Design choice: the 30 min grace keeps on-time 1 h sends at night as the rule was written (a start at 07:30 still gets its 06:30 reminder); only late sends wait for 07:00.
- **F2.** `app/api/cron/reminders/route.ts`: every attempt increments `reminder_attempts` in the claim; after 3 failed attempts the claim is kept and logged (`MAX_FAILED_ATTEMPTS`). The query falls back to the old columns when 0104 is missing (no cap then). Not unit tested (route with database); covered by tsc and reading.
- **F3.** `lib/bookingConfirmation.ts`: selects `slot_discount_ore` and retries without it on 42703/PGRST204. The booking insert in `app/api/bookings/route.ts` is unchanged on purpose: it only sends the column for a deal booking, and silently dropping it would lose the record of the deal. If the code ships before 0103, only deal bookings fail (with the generic message).
- **F4.** `lib/bookingNotify.ts` (sendToCustomer catch): logs the message only, e-mail addresses replaced by [email], 300 characters, no recipient.
- **F5.** `app/api/bookings/route.ts`: insert failure and the outer catch return a generic message ("Could not save the booking. Please try again."); the real error is logged.
- **F6.** `app/api/chat/photo/route.ts` + `lib/chat/flow.ts`: missing, zero or too big Content-Length is refused first, then the new `photoPreGate` (per-IP count, before `formData()`); `photoGate` now counts a null IP in the shared "none" bucket. `app/api/callback/business/route.ts`: missing or over 8000 Content-Length is refused before `request.text()`, per-IP rate check moved before parsing, null IP uses "none". Not run against a server; checked by tsc/eslint and reading.
- **F7.** `202612080102_business_leads.sql` and `202612080103_slot_deals.sql`: wrapped in `begin; set local lock_timeout = '5s'; ... commit;` with `notify pgrst, 'reload schema';` after (added to 0102). Statements unchanged. New `202612080104_reminders.sql`: `rescheduled_at timestamptz`, `reminder_attempts integer not null default 0 check (>= 0)`, same pattern. Not applied.
- **F8.** `app/admin/settings/page.tsx`: stray blank lines around the slot deal card removed.
- Types: `lib/supabase/server.ts` booking row has optional `rescheduled_at` and `reminder_attempts`.

Could not fix / notes: nothing skipped. Apply order is still 0101, 0102, 0103, 0104; the code works before 0104 (reminders without the cap and without the reschedule base) and before 0103 (confirmation page only).
