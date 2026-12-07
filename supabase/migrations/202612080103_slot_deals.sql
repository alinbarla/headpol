-- Slot deals (2026-12-08): a small discount on a day with no active booking,
-- at least 2 and at most 7 Stockholm days ahead (owner-editable, setting key
-- 'slot_deal_settings', no row needed: the app has defaults).
--
-- bookings.slot_discount_ore is what the deal took off this booking. It is its
-- own column: discount_ore stays gift cards only. Order of the amount:
-- catalog price, then the slot deal, then the gift card on what is left, so
-- price_ore (the amount to collect after the job) already includes the deal.
-- Frozen on reschedule: nothing re-prices a booking, and nothing writes this
-- column except the booking route when the booking is created.
--
-- Existing rows keep 0. Apply this before the deploy that reads the column.

-- Don't queue behind a long lock on bookings: fail fast and retry the
-- migration instead of blocking the booking form.
begin;
set local lock_timeout = '5s';

alter table public.bookings
  add column if not exists slot_discount_ore integer not null default 0
    check (slot_discount_ore >= 0);

comment on column public.bookings.slot_discount_ore is
  'What the slot deal (empty day, 2-7 days ahead) took off price_ore. Gift cards use discount_ore.';

commit;

notify pgrst, 'reload schema';
