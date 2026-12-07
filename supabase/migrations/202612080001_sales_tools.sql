-- Sales tools (2026-12-08): gift cards with rewards for both sides, callback
-- requests from the website, and owner-sent follow-ups for Leads.
--
-- Gift cards follow the pay-after-the-job model (no online payment):
--   * giveaway: issued to the customer when Teo marks their job Completed, to
--     give to a friend. The friend gets the card value off their first job.
--   * paid:     a gift card the customer buys (added to their job, or sold by
--     Teo in person). Issued when that job is Completed, or by Teo by hand.
--   * reward:   the giver's thank-you, issued when a card they gave away is
--     used on a job that Teo marks Completed.
-- A card is reserved on a booking when the visitor enters its code, and only
-- spent when that booking is Completed. Cancel / no-show releases it.
--
-- Every table is service-role only: RLS on with no policies, and nothing
-- granted to anon/authenticated (same as 202609120001 and 202612070001).
-- Every function is service-role only too (execute revoked from public,
-- anon and authenticated), with search_path pinned to public, pg_temp.

-- Don't queue behind a long lock on bookings (the alter table below): fail
-- fast and retry the migration instead of blocking the booking form.
set lock_timeout = '5s';

create table if not exists public.gift_cards (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^SP-[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  kind text not null check (kind in ('giveaway', 'paid', 'reward')),
  -- pending: paid card waiting for its job / payment; active: usable;
  -- used: balance spent; cancelled: voided by Teo.
  status text not null default 'pending'
    check (status in ('pending', 'active', 'used', 'cancelled')),
  value_ore integer not null check (value_ore > 0 and value_ore <= 2000000),
  balance_ore integer not null check (balance_ore >= 0),
  -- The booking whose completion issues this card (giveaway / paid add-on).
  source_booking_id uuid references public.bookings (id) on delete set null,
  -- For reward cards: the card whose use earned this reward.
  parent_card_id uuid references public.gift_cards (id) on delete set null,
  -- Who receives the email with the PDF (the customer / buyer / giver).
  -- Stored lower-cased by the app (lib/giftcards/engine.ts createGiftCard),
  -- so lookups use plain equality and the plain index below.
  owner_name text check (char_length(owner_name) <= 120),
  owner_email text check (char_length(owner_email) <= 200),
  owner_phone text check (char_length(owner_phone) <= 40),
  -- Optional, printed on the PDF.
  recipient_name text check (char_length(recipient_name) <= 120),
  message text check (char_length(message) <= 300),
  -- Only first-time customers may use a giveaway card (checked in the app).
  new_customers_only boolean not null default false,
  created_by text not null default 'system'
    check (created_by in ('system', 'admin', 'request')),
  issued_at timestamptz,
  expires_at timestamptz,
  email_sent_at timestamptz,
  email_error text check (char_length(email_error) <= 500),
  cancelled_at timestamptz,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gift_cards_balance_le_value check (balance_ore <= value_ore)
);

-- Idempotency: one giveaway card per completed booking, one reward per used card.
create unique index if not exists gift_cards_one_giveaway_per_booking
  on public.gift_cards (source_booking_id) where kind = 'giveaway';
create unique index if not exists gift_cards_one_reward_per_parent
  on public.gift_cards (parent_card_id) where kind = 'reward';
create index if not exists gift_cards_status_created_idx
  on public.gift_cards (status, created_at desc);
create index if not exists gift_cards_owner_email_idx
  on public.gift_cards (owner_email);
create index if not exists gift_cards_source_booking_idx
  on public.gift_cards (source_booking_id);
-- Foreign key index (on delete set null from the parent card, admin lookups).
create index if not exists gift_cards_parent_card_idx
  on public.gift_cards (parent_card_id);

create table if not exists public.gift_card_redemptions (
  id uuid primary key default gen_random_uuid(),
  gift_card_id uuid not null references public.gift_cards (id) on delete cascade,
  -- One code per booking. Deleting the booking keeps the spend history
  -- (booking_id becomes null); the app releases an open reservation before
  -- it deletes a booking, and the reconcile pass releases any left over.
  booking_id uuid unique references public.bookings (id) on delete set null,
  amount_ore integer not null check (amount_ore > 0),
  status text not null default 'reserved'
    check (status in ('reserved', 'redeemed', 'released')),
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  released_at timestamptz
);

-- A card can be reserved on at most one open booking at a time.
create unique index if not exists gift_card_redemptions_one_open_reservation
  on public.gift_card_redemptions (gift_card_id) where status = 'reserved';
create index if not exists gift_card_redemptions_card_idx
  on public.gift_card_redemptions (gift_card_id);

-- What the gift card took off this booking. price_ore stays the amount to
-- collect after the job (already discounted), so Payments and CSV stay right.
alter table public.bookings
  add column if not exists discount_ore integer not null default 0
    check (discount_ore >= 0);

create table if not exists public.callback_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text check (char_length(name) <= 120),
  phone text not null check (char_length(phone) between 6 and 40),
  -- e.g. 'asap', 'today', 'evening', 'tomorrow'
  preferred_time text check (char_length(preferred_time) <= 40),
  topic text check (char_length(topic) <= 300),
  page text check (char_length(page) <= 300),
  source text not null default 'site' check (source in ('site', 'chat')),
  status text not null default 'new'
    check (status in ('new', 'called', 'no_answer', 'booked', 'closed')),
  note text check (char_length(note) <= 1000),
  handled_at timestamptz,
  ip_hash text
);

create index if not exists callback_requests_status_created_idx
  on public.callback_requests (status, created_at desc);
create index if not exists callback_requests_ip_created_idx
  on public.callback_requests (ip_hash, created_at desc);
-- Global hourly counts (owner email / push caps) and the 12-month prune.
create index if not exists callback_requests_created_idx
  on public.callback_requests (created_at);
-- Global hourly cap on gift card code checks (rows of kind 'gc_check').
create index if not exists chat_hits_kind_created_idx
  on public.chat_hits (kind, created_at desc);

-- Leads: one owner-pressed follow-up email per lead.
alter table public.dropped_visitors
  add column if not exists followup_sent_at timestamptz;

alter table public.gift_cards enable row level security;
alter table public.gift_card_redemptions enable row level security;
alter table public.callback_requests enable row level security;

revoke all on table public.gift_cards from anon, authenticated, public;
revoke all on table public.gift_card_redemptions from anon, authenticated, public;
revoke all on table public.callback_requests from anon, authenticated, public;

comment on table public.gift_cards is
  'Gift cards (giveaway / paid / reward). Service role only via the app.';
comment on table public.gift_card_redemptions is
  'Gift card reserved on a booking, spent when the booking is Completed.';
comment on table public.callback_requests is
  'Ring mig upp requests from the website. Service role only via the app.';

-- When gift cards went live (the first time this migration ran). Jobs dated
-- before this day never get cards (no backfill); the app reads it for the
-- reconcile pass and for re-runs of a Completed job. Kept on re-runs.
insert into public.settings (key, value)
values ('gift_cards_launched_at', to_jsonb(now()))
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Money functions. Each runs in one transaction and takes its row locks in
-- the same order: bookings, then gift_cards, then gift_card_redemptions.
-- Expected refusals come back as an outcome; anything that doesn't add up
-- (a write that hits no row, a discount that doesn't match the reservation)
-- raises, so the whole call rolls back and nothing is half done.
-- ---------------------------------------------------------------------------

-- Reserves a card on an open booking and lowers the booking's price_ore by the
-- discount (discount_ore records it), together. The amount is the smallest of
-- the card balance, p_max_ore (the product price) and the booking's price.
-- Outcome 'ok' (also when this card is already reserved on this booking),
-- or a refusal: 'booking_missing', 'not_active' (booking closed or card not
-- active), 'not_found', 'used', 'expired', 'reserved', 'already_applied',
-- 'nothing_to_discount'. A released row for the booking is reused
-- (booking_id is unique).
create or replace function public.reserve_gift_card(
  p_booking_id uuid,
  p_card_id uuid,
  p_max_ore integer
)
returns table (outcome text, reserved_id uuid, reserved_ore integer)
language plpgsql
set search_path = public, pg_temp
set lock_timeout = '5s'
as $fn$
declare
  v_booking record;
  v_card record;
  -- Scalars, not a record: the redemption may not exist.
  v_row_id uuid;
  v_row_card uuid;
  v_row_status text;
  v_row_ore integer;
  v_amount integer;
  v_id uuid;
  v_n integer;
begin
  select b.id, b.status, b.price_ore, b.discount_ore
    into v_booking
    from public.bookings b
   where b.id = p_booking_id
     for update;
  if not found then
    return query select 'booking_missing'::text, null::uuid, 0;
    return;
  end if;
  if v_booking.status in ('cancelled', 'expired', 'no_show', 'completed') then
    return query select 'not_active'::text, null::uuid, 0;
    return;
  end if;

  select c.id, c.status, c.balance_ore, c.expires_at
    into v_card
    from public.gift_cards c
   where c.id = p_card_id
     for update;
  if not found then
    return query select 'not_found'::text, null::uuid, 0;
    return;
  end if;

  select r.id, r.gift_card_id, r.status, r.amount_ore
    into v_row_id, v_row_card, v_row_status, v_row_ore
    from public.gift_card_redemptions r
   where r.booking_id = p_booking_id
     for update;

  -- Retry / double submit: the same card is already reserved here.
  if v_row_status = 'reserved' and v_row_card = p_card_id then
    return query select 'ok'::text, v_row_id, v_row_ore;
    return;
  end if;
  if coalesce(v_row_status, 'released') <> 'released' or v_booking.discount_ore > 0 then
    return query select 'already_applied'::text, null::uuid, 0;
    return;
  end if;

  if v_card.status = 'used' or (v_card.status = 'active' and v_card.balance_ore <= 0) then
    return query select 'used'::text, null::uuid, 0;
    return;
  end if;
  if v_card.status <> 'active' then
    return query select 'not_active'::text, null::uuid, 0;
    return;
  end if;
  if v_card.expires_at is not null and v_card.expires_at < now() then
    return query select 'expired'::text, null::uuid, 0;
    return;
  end if;
  if exists (
    select 1 from public.gift_card_redemptions r
     where r.gift_card_id = p_card_id and r.status = 'reserved'
  ) then
    return query select 'reserved'::text, null::uuid, 0;
    return;
  end if;

  v_amount := least(v_card.balance_ore, greatest(coalesce(p_max_ore, 0), 0), v_booking.price_ore);
  if v_amount <= 0 then
    return query select 'nothing_to_discount'::text, null::uuid, 0;
    return;
  end if;

  if v_row_id is not null then
    update public.gift_card_redemptions r
       set gift_card_id = p_card_id,
           amount_ore = v_amount,
           status = 'reserved',
           created_at = now(),
           redeemed_at = null,
           released_at = null
     where r.id = v_row_id and r.status = 'released'
    returning r.id into v_id;
  else
    insert into public.gift_card_redemptions (gift_card_id, booking_id, amount_ore, status)
    values (p_card_id, p_booking_id, v_amount, 'reserved')
    returning id into v_id;
  end if;
  if v_id is null then
    raise exception 'reserve_gift_card: the redemption write hit no row (booking %)', p_booking_id;
  end if;

  update public.bookings b
     set price_ore = b.price_ore - v_amount,
         discount_ore = v_amount
   where b.id = p_booking_id and b.discount_ore = 0 and b.price_ore >= v_amount;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'reserve_gift_card: booking % money did not match', p_booking_id;
  end if;

  return query select 'ok'::text, v_id, v_amount;
end;
$fn$;

-- Gives a booking's reserved card back and puts the booking back to full
-- price (price_ore up by the amount, discount_ore to 0), together. Only acts
-- on a 'reserved' row: a spent (redeemed) card on a Completed job stays
-- spent. Returns no row when there was nothing to release.
create or replace function public.release_gift_card_reservation(p_booking_id uuid)
returns table (released_id uuid, released_ore integer)
language plpgsql
set search_path = public, pg_temp
set lock_timeout = '5s'
as $fn$
declare
  v_booking record;
  v_row record;
  v_n integer;
begin
  select b.id, b.discount_ore
    into v_booking
    from public.bookings b
   where b.id = p_booking_id
     for update;
  if not found then
    return;
  end if;

  select r.id, r.amount_ore
    into v_row
    from public.gift_card_redemptions r
   where r.booking_id = p_booking_id and r.status = 'reserved'
     for update;
  if not found then
    return;
  end if;

  if v_booking.discount_ore <> v_row.amount_ore then
    raise exception 'release_gift_card_reservation: booking % discount % does not match the reservation %',
      p_booking_id, v_booking.discount_ore, v_row.amount_ore;
  end if;

  update public.gift_card_redemptions r
     set status = 'released', released_at = now()
   where r.id = v_row.id and r.status = 'reserved';
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'release_gift_card_reservation: redemption % changed meanwhile', v_row.id;
  end if;

  update public.bookings b
     set price_ore = b.price_ore + v_row.amount_ore,
         discount_ore = 0
   where b.id = p_booking_id;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'release_gift_card_reservation: booking % not updated', p_booking_id;
  end if;

  return query select v_row.id, v_row.amount_ore;
end;
$fn$;

-- Moves an open reservation and its discount from one booking row to another
-- (flows that replace a booking with a new row). Outcome 'ok', 'nothing' (no
-- open reservation on the source), or a refusal: 'same_booking',
-- 'booking_missing', 'target_closed', 'target_has_code', 'target_price_too_low'.
create or replace function public.move_gift_card_reservation(p_from_booking_id uuid, p_to_booking_id uuid)
returns table (outcome text, moved_ore integer)
language plpgsql
set search_path = public, pg_temp
set lock_timeout = '5s'
as $fn$
declare
  v_from record;
  v_to record;
  v_row record;
  v_n integer;
begin
  if p_from_booking_id = p_to_booking_id then
    return query select 'same_booking'::text, 0;
    return;
  end if;

  -- Both booking rows, always in id order so two moves can't deadlock.
  perform 1
     from public.bookings b
    where b.id in (p_from_booking_id, p_to_booking_id)
    order by b.id
      for update;

  select b.id, b.status, b.price_ore, b.discount_ore into v_from
    from public.bookings b where b.id = p_from_booking_id;
  if not found then
    return query select 'booking_missing'::text, 0;
    return;
  end if;
  select b.id, b.status, b.price_ore, b.discount_ore into v_to
    from public.bookings b where b.id = p_to_booking_id;
  if not found then
    return query select 'booking_missing'::text, 0;
    return;
  end if;

  select r.id, r.amount_ore
    into v_row
    from public.gift_card_redemptions r
   where r.booking_id = p_from_booking_id and r.status = 'reserved'
     for update;
  if not found then
    return query select 'nothing'::text, 0;
    return;
  end if;

  if v_to.status in ('cancelled', 'expired', 'no_show', 'completed') then
    return query select 'target_closed'::text, 0;
    return;
  end if;
  if v_to.discount_ore > 0 or exists (
    select 1 from public.gift_card_redemptions r where r.booking_id = p_to_booking_id
  ) then
    return query select 'target_has_code'::text, 0;
    return;
  end if;
  if v_to.price_ore < v_row.amount_ore then
    return query select 'target_price_too_low'::text, 0;
    return;
  end if;
  if v_from.discount_ore <> v_row.amount_ore then
    raise exception 'move_gift_card_reservation: booking % discount % does not match the reservation %',
      p_from_booking_id, v_from.discount_ore, v_row.amount_ore;
  end if;

  update public.gift_card_redemptions r
     set booking_id = p_to_booking_id
   where r.id = v_row.id and r.status = 'reserved' and r.booking_id = p_from_booking_id;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'move_gift_card_reservation: redemption % changed meanwhile', v_row.id;
  end if;

  update public.bookings b
     set price_ore = b.price_ore + v_row.amount_ore,
         discount_ore = 0
   where b.id = p_from_booking_id;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'move_gift_card_reservation: booking % not updated', p_from_booking_id;
  end if;

  update public.bookings b
     set price_ore = b.price_ore - v_row.amount_ore,
         discount_ore = v_row.amount_ore
   where b.id = p_to_booking_id and b.discount_ore = 0;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'move_gift_card_reservation: booking % not updated', p_to_booking_id;
  end if;

  return query select 'ok'::text, v_row.amount_ore;
end;
$fn$;

-- Spends a booking's reserved gift card in one transaction: the redemption
-- flips reserved -> redeemed and the card balance drops by the same amount
-- (card 'used' at 0). Idempotent: a second call returns spent_now = false.
create or replace function public.spend_gift_card_redemption(p_booking_id uuid)
returns table (redemption_id uuid, spent_now boolean)
language plpgsql
set search_path = public, pg_temp
set lock_timeout = '5s'
as $fn$
declare
  v_row record;
  v_card record;
  v_n integer;
begin
  -- Same lock order as the other money functions: booking, card, redemption.
  perform 1 from public.bookings b where b.id = p_booking_id for update;

  select r.id, r.gift_card_id, r.amount_ore
    into v_row
    from public.gift_card_redemptions r
   where r.booking_id = p_booking_id and r.status = 'reserved';
  if not found then
    return query
      select g.id, false from public.gift_card_redemptions g
       where g.booking_id = p_booking_id and g.status = 'redeemed';
    return;
  end if;

  select c.id, c.balance_ore into v_card
    from public.gift_cards c
   where c.id = v_row.gift_card_id
     for update;
  if not found then
    raise exception 'spend_gift_card_redemption: card of redemption % is missing', v_row.id;
  end if;

  update public.gift_card_redemptions r
     set status = 'redeemed', redeemed_at = now()
   where r.id = v_row.id and r.status = 'reserved';
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'spend_gift_card_redemption: redemption % changed meanwhile', v_row.id;
  end if;

  update public.gift_cards c
     set balance_ore = greatest(0, c.balance_ore - v_row.amount_ore),
         status = case
           when greatest(0, c.balance_ore - v_row.amount_ore) = 0 and c.status = 'active' then 'used'
           else c.status
         end,
         updated_at = now()
   where c.id = v_row.gift_card_id;
  get diagnostics v_n = row_count;
  if v_n <> 1 then
    raise exception 'spend_gift_card_redemption: card % not updated', v_row.gift_card_id;
  end if;

  return query select v_row.id, true;
end;
$fn$;

revoke all on function public.reserve_gift_card(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.release_gift_card_reservation(uuid) from public, anon, authenticated;
revoke all on function public.move_gift_card_reservation(uuid, uuid) from public, anon, authenticated;
revoke all on function public.spend_gift_card_redemption(uuid) from public, anon, authenticated;
grant execute on function public.reserve_gift_card(uuid, uuid, integer) to service_role;
grant execute on function public.release_gift_card_reservation(uuid) to service_role;
grant execute on function public.move_gift_card_reservation(uuid, uuid) to service_role;
grant execute on function public.spend_gift_card_redemption(uuid) to service_role;

notify pgrst, 'reload schema';
