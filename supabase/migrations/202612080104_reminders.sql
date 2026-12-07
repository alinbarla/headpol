-- Reminder follow-ups (2026-12-08, audit round 2, F1 + F2).
--
-- rescheduled_at: set by the admin reschedule action. The reminder rule counts
-- lead time from the later of created_at and rescheduled_at, so a booking moved
-- at 22:30 to 08:00 is not reminded right away at night.
-- reminder_attempts: every send attempt by the reminders cron; after 3 failed
-- attempts the claim is kept so a mail that may have been accepted is not
-- repeated every 10 minutes.
--
-- Existing rows get null / 0. Idempotent. Apply before the deploy that reads
-- the columns (the code also tolerates the columns missing).

begin;
set local lock_timeout = '5s';

alter table public.bookings
  add column if not exists rescheduled_at timestamptz,
  add column if not exists reminder_attempts integer not null default 0
    check (reminder_attempts >= 0);

comment on column public.bookings.rescheduled_at is
  'When the booking was last moved by an admin. Base for the reminder lead time together with created_at.';
comment on column public.bookings.reminder_attempts is
  'Reminder send attempts by the cron. Capped at 3 failures.';

commit;

notify pgrst, 'reload schema';
