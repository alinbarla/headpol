-- Funnel counters: allow the step 'sticky_book_clicked' (mobile sticky booking
-- bar, sales loop run 3, 2026-12-08). Additive: only widens the step check.

begin;
set local lock_timeout = '5s';

alter table public.funnel_counts drop constraint if exists funnel_counts_step_check;
alter table public.funnel_counts add constraint funnel_counts_step_check check (step in (
  'booking_seen', 'date_picked', 'time_picked', 'details_started', 'submit_clicked',
  'phone_clicked', 'chat_opened', 'chat_message_sent', 'callback_sent',
  'giftcard_requested', 'quote_sent', 'sticky_book_clicked'
));

commit;

notify pgrst, 'reload schema';
