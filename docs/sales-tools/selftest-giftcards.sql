-- Gift card self-test. Run AFTER 202612080001_sales_tools.sql is applied.
-- Everything is one DO block that ends by raising an exception on purpose,
-- so the database ALWAYS rolls it back, whatever client runs it (psql, the
-- Supabase SQL editor, autocommit or not). Nothing is kept.
--
-- Expected result: the run "fails" with
--   ERROR:  SELFTEST PASSED (rolled back on purpose)
-- Any other error is a real failure (the message says which check).
-- Every check also prints "ok - ..." as a NOTICE.
--
--   psql "$DATABASE_URL" -f docs/sales-tools/selftest-giftcards.sql
--   (or paste into the Supabase SQL editor)
--
-- Uses throw-away bookings on 2099-01-05 at 03:00-06:00 (no real slot).
-- Before running against production: the only trigger on bookings found in the
-- migrations is bookings_set_updated_at (no side effects). Check for any newer
-- insert/update triggers or webhooks on bookings first; the rollback undoes rows,
-- not calls a trigger makes outside the database.

do $$
declare
  booking_a uuid;
  booking_b uuid;
  booking_c uuid;
  booking_d uuid;
  card_paid uuid;
  card_other uuid;
  card_giveaway uuid;
  card_r uuid;
  res record;
  first_id uuid;
  n integer;
  fn text;
begin
  -- 0. Service-role only: no table privilege for anon/authenticated, RLS on,
  -- and the money functions are not executable by public/anon/authenticated,
  -- with search_path pinned.
  if exists (
    select 1
    from unnest(array['anon', 'authenticated']) as r(role_name),
         unnest(array['public.gift_cards', 'public.gift_card_redemptions', 'public.callback_requests']) as t(table_name),
         unnest(array['select', 'insert', 'update', 'delete']) as p(priv)
    where has_table_privilege(r.role_name, t.table_name, p.priv)
  ) then
    raise exception 'gift card tables grant a privilege to anon/authenticated';
  end if;
  if exists (
    select 1 from pg_class
    where oid in ('public.gift_cards'::regclass, 'public.gift_card_redemptions'::regclass, 'public.callback_requests'::regclass)
      and not relrowsecurity
  ) then
    raise exception 'RLS is off on a sales tools table';
  end if;
  foreach fn in array array[
    'public.reserve_gift_card(uuid, uuid, integer)',
    'public.release_gift_card_reservation(uuid)',
    'public.move_gift_card_reservation(uuid, uuid)',
    'public.spend_gift_card_redemption(uuid)'
  ] loop
    if has_function_privilege('anon', fn, 'execute')
       or has_function_privilege('authenticated', fn, 'execute') then
      raise exception '% is executable by anon/authenticated', fn;
    end if;
    if not has_function_privilege('service_role', fn, 'execute') then
      raise exception '% is not executable by service_role', fn;
    end if;
    if not exists (
      select 1 from pg_proc
       where oid = fn::regprocedure
         and proconfig @> array['search_path=public, pg_temp']
    ) then
      raise exception '% has no pinned search_path', fn;
    end if;
  end loop;
  raise notice 'ok - tables and functions are service-role only, RLS on, search_path pinned';

  insert into public.bookings (booking_date, booking_time, status, source, payment_status, price_ore, service_id, customer_name, customer_email, customer_phone)
  values ('2099-01-05', '03:00', 'confirmed', 'admin', 'unpaid', 89900, 'polering', 'Selftest A', 'selftest-a@example.invalid', '0700000001')
  returning id into booking_a;
  insert into public.bookings (booking_date, booking_time, status, source, payment_status, price_ore, service_id, customer_name, customer_email, customer_phone)
  values ('2099-01-05', '04:00', 'confirmed', 'admin', 'unpaid', 89900, 'polering', 'Selftest B', 'selftest-b@example.invalid', '0700000002')
  returning id into booking_b;
  insert into public.bookings (booking_date, booking_time, status, source, payment_status, price_ore, service_id, customer_name, customer_email, customer_phone)
  values ('2099-01-05', '05:00', 'confirmed', 'admin', 'unpaid', 89900, 'polering', 'Selftest C', 'selftest-c@example.invalid', '0700000003')
  returning id into booking_c;
  insert into public.bookings (booking_date, booking_time, status, source, payment_status, price_ore, service_id, customer_name, customer_email, customer_phone)
  values ('2099-01-05', '06:00', 'confirmed', 'admin', 'unpaid', 89900, 'polering', 'Selftest D', 'selftest-d@example.invalid', '0700000004')
  returning id into booking_d;

  -- 1. Code format is enforced by the database too.
  begin
    insert into public.gift_cards (code, kind, value_ore, balance_ore) values ('SP-TEST-0000', 'paid', 50000, 50000);
    raise exception 'bad code was accepted';
  exception when check_violation then
    raise notice 'ok - malformed code refused (SP-TEST-0000)';
  end;

  insert into public.gift_cards (code, kind, status, value_ore, balance_ore, issued_at, expires_at)
  values ('SP-SELF-TST2', 'paid', 'active', 50000, 50000, now(), now() + interval '30 days')
  returning id into card_paid;
  insert into public.gift_cards (code, kind, status, value_ore, balance_ore, issued_at, expires_at)
  values ('SP-SELF-TST3', 'paid', 'active', 20000, 20000, now(), now() + interval '30 days')
  returning id into card_other;

  -- 2. Balance can never go below 0 or above the value.
  begin
    update public.gift_cards set balance_ore = -1 where id = card_paid;
    raise exception 'negative balance was accepted';
  exception when check_violation then
    raise notice 'ok - balance below 0 refused';
  end;
  begin
    update public.gift_cards set balance_ore = 50001 where id = card_paid;
    raise exception 'balance above value was accepted';
  exception when check_violation then
    raise notice 'ok - balance above value refused';
  end;

  -- 3. One open reservation per card (the unique index backstop).
  insert into public.gift_card_redemptions (gift_card_id, booking_id, amount_ore, status)
  values (card_paid, booking_a, 50000, 'reserved');
  begin
    insert into public.gift_card_redemptions (gift_card_id, booking_id, amount_ore, status)
    values (card_paid, booking_b, 50000, 'reserved');
    raise exception 'a card was reserved on two open bookings';
  exception when unique_violation then
    raise notice 'ok - card cannot be reserved on two open bookings';
  end;

  -- 4. One code per booking.
  begin
    insert into public.gift_card_redemptions (gift_card_id, booking_id, amount_ore, status)
    values (card_other, booking_a, 20000, 'reserved');
    raise exception 'a booking got two codes';
  exception when unique_violation then
    raise notice 'ok - one code per booking';
  end;

  -- 5. Spending runs in one transaction (spend_gift_card_redemption): the first
  -- call flips the redemption and lowers the balance, a second call does nothing.
  select count(*) into n from public.spend_gift_card_redemption(booking_a) s where s.spent_now;
  if n <> 1 then raise exception 'first spend did not flip (% rows)', n; end if;
  select count(*) into n from public.spend_gift_card_redemption(booking_a) s where s.spent_now;
  if n <> 0 then raise exception 'second spend flipped again (% rows)', n; end if;
  select count(*) into n from public.gift_card_redemptions
   where booking_id = booking_a and status = 'redeemed';
  if n <> 1 then raise exception 'redemption not redeemed'; end if;
  if (select balance_ore from public.gift_cards where id = card_paid) <> 0 then
    raise exception 'balance is not 0 after spending the whole card';
  end if;
  if (select status from public.gift_cards where id = card_paid) <> 'used' then
    raise exception 'card is not used after spending the whole card';
  end if;
  raise notice 'ok - a reservation is spent once; balance 0 and status used after a full spend';

  -- 6. Release frees the card for another booking.
  insert into public.gift_card_redemptions (gift_card_id, booking_id, amount_ore, status)
  values (card_other, booking_b, 20000, 'reserved');
  update public.gift_card_redemptions set status = 'released', released_at = now()
  where booking_id = booking_b and status = 'reserved';
  -- The same row can be re-reserved (booking_id is unique for every status).
  update public.gift_card_redemptions set status = 'reserved', released_at = null
  where booking_id = booking_b and status = 'released';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 're-reserve after release failed'; end if;
  raise notice 'ok - released reservation can be reserved again';

  -- 7. One giveaway per completed booking, one reward per used card.
  insert into public.gift_cards (code, kind, value_ore, balance_ore, source_booking_id, new_customers_only)
  values ('SP-SELF-GVW2', 'giveaway', 20000, 20000, booking_a, true)
  returning id into card_giveaway;
  begin
    insert into public.gift_cards (code, kind, value_ore, balance_ore, source_booking_id, new_customers_only)
    values ('SP-SELF-GVW3', 'giveaway', 20000, 20000, booking_a, true);
    raise exception 'two giveaway cards for one booking';
  exception when unique_violation then
    raise notice 'ok - one giveaway card per booking';
  end;
  insert into public.gift_cards (code, kind, value_ore, balance_ore, parent_card_id, source_booking_id)
  values ('SP-SELF-RWD2', 'reward', 20000, 20000, card_giveaway, booking_b);
  begin
    insert into public.gift_cards (code, kind, value_ore, balance_ore, parent_card_id, source_booking_id)
    values ('SP-SELF-RWD3', 'reward', 20000, 20000, card_giveaway, booking_b);
    raise exception 'two rewards for one used card';
  exception when unique_violation then
    raise notice 'ok - one reward per used card';
  end;

  -- 8. Paid value range and text limits.
  begin
    insert into public.gift_cards (code, kind, value_ore, balance_ore) values ('SP-SELF-BIG2', 'paid', 2000001, 2000001);
    raise exception 'value above 20 000 kr accepted';
  exception when check_violation then
    raise notice 'ok - value above 20 000 kr refused';
  end;
  begin
    insert into public.gift_cards (code, kind, value_ore, balance_ore, message)
    values ('SP-SELF-MSG2', 'paid', 50000, 50000, repeat('x', 301));
    raise exception 'message over 300 chars accepted';
  exception when check_violation then
    raise notice 'ok - message over 300 characters refused';
  end;

  -- 9. bookings.discount_ore exists, defaults to 0 and is never negative.
  if (select discount_ore from public.bookings where id = booking_b) <> 0 then
    raise exception 'discount_ore default is not 0';
  end if;
  begin
    update public.bookings set discount_ore = -1 where id = booking_b;
    raise exception 'negative discount accepted';
  exception when check_violation then
    raise notice 'ok - discount_ore defaults to 0 and refuses negatives';
  end;

  -- 10. Deleting a booking keeps the spend history: the redemption survives
  -- with booking_id null (on delete set null) and the card loses the link.
  -- A reservation left open that way is released by the app's reconcile pass.
  delete from public.bookings where id = booking_b;
  select count(*) into n from public.gift_card_redemptions
   where gift_card_id = card_other and booking_id is null;
  if n <> 1 then
    raise exception 'redemption of a deleted booking was not kept with a null booking_id';
  end if;
  if (select source_booking_id from public.gift_cards where code = 'SP-SELF-RWD2') is not null then
    raise exception 'card still points at a deleted booking';
  end if;
  update public.gift_card_redemptions set status = 'released', released_at = now()
   where booking_id is null and status = 'reserved' and gift_card_id = card_other;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'orphan reservation could not be released'; end if;
  raise notice 'ok - deleting a booking keeps its redemption (booking_id null) and unlinks cards';

  -- 11. reserve_gift_card: reserves and lowers the booking money together.
  insert into public.gift_cards (code, kind, status, value_ore, balance_ore, issued_at, expires_at)
  values ('SP-SELF-RSV2', 'paid', 'active', 50000, 50000, now(), now() + interval '30 days')
  returning id into card_r;
  select * into res from public.reserve_gift_card(booking_c, card_r, 89900);
  if res.outcome <> 'ok' or res.reserved_ore <> 50000 then
    raise exception 'reserve failed: % %', res.outcome, res.reserved_ore;
  end if;
  first_id := res.reserved_id;
  if (select price_ore from public.bookings where id = booking_c) <> 39900
     or (select discount_ore from public.bookings where id = booking_c) <> 50000 then
    raise exception 'reserve did not set price 39900 / discount 50000';
  end if;
  raise notice 'ok - reserve lowers price_ore and sets discount_ore with the reservation';

  -- 12. Reserving the same card again: same booking is idempotent, another
  -- open booking is refused.
  select * into res from public.reserve_gift_card(booking_c, card_r, 89900);
  if res.outcome <> 'ok' or res.reserved_id <> first_id then
    raise exception 'second reserve on the same booking was not idempotent: %', res.outcome;
  end if;
  select * into res from public.reserve_gift_card(booking_d, card_r, 89900);
  if res.outcome <> 'reserved' then
    raise exception 'card reserved twice: outcome %', res.outcome;
  end if;
  if (select discount_ore from public.bookings where id = booking_d) <> 0 then
    raise exception 'refused reserve changed the other booking';
  end if;
  raise notice 'ok - reserving twice is refused (and idempotent on the same booking)';

  -- 13. release_gift_card_reservation restores the booking money; a second
  -- release does nothing.
  select count(*) into n from public.release_gift_card_reservation(booking_c);
  if n <> 1 then raise exception 'release did not release (% rows)', n; end if;
  if (select price_ore from public.bookings where id = booking_c) <> 89900
     or (select discount_ore from public.bookings where id = booking_c) <> 0 then
    raise exception 'release did not restore price 89900 / discount 0';
  end if;
  if (select status from public.gift_card_redemptions where id = first_id) <> 'released' then
    raise exception 'release did not mark the redemption released';
  end if;
  select count(*) into n from public.release_gift_card_reservation(booking_c);
  if n <> 0 then raise exception 'second release released again'; end if;
  raise notice 'ok - release restores the booking money, once';

  -- 14. Reserve again (reuses the released row), then move it to booking D.
  select * into res from public.reserve_gift_card(booking_c, card_r, 89900);
  if res.outcome <> 'ok' or res.reserved_id <> first_id then
    raise exception 're-reserve did not reuse the released row: %', res.outcome;
  end if;
  select * into res from public.move_gift_card_reservation(booking_c, booking_d);
  if res.outcome <> 'ok' or res.moved_ore <> 50000 then
    raise exception 'move failed: %', res.outcome;
  end if;
  if (select price_ore from public.bookings where id = booking_c) <> 89900
     or (select discount_ore from public.bookings where id = booking_c) <> 0 then
    raise exception 'move did not restore the source booking';
  end if;
  if (select price_ore from public.bookings where id = booking_d) <> 39900
     or (select discount_ore from public.bookings where id = booking_d) <> 50000 then
    raise exception 'move did not discount the target booking';
  end if;
  if (select booking_id from public.gift_card_redemptions where id = first_id) <> booking_d then
    raise exception 'move did not move the redemption';
  end if;
  raise notice 'ok - move moves the reservation and the money together';

  -- 15. A mismatch rolls the call back: release with a tampered discount raises.
  update public.bookings set discount_ore = 1 where id = booking_d;
  begin
    perform * from public.release_gift_card_reservation(booking_d);
    raise exception 'release accepted a discount that does not match';
  exception when raise_exception then
    if sqlerrm not like 'release_gift_card_reservation:%' then raise; end if;
    raise notice 'ok - a money mismatch raises instead of half-releasing';
  end;
  update public.bookings set discount_ore = 50000 where id = booking_d;

  -- 16. Spend the moved reservation: balance 0, status used; a used card can't be reserved.
  select count(*) into n from public.spend_gift_card_redemption(booking_d) s where s.spent_now;
  if n <> 1 then raise exception 'spend after move did not flip'; end if;
  if (select balance_ore from public.gift_cards where id = card_r) <> 0
     or (select status from public.gift_cards where id = card_r) <> 'used' then
    raise exception 'card not at balance 0 / used after spend';
  end if;
  select * into res from public.reserve_gift_card(booking_c, card_r, 89900);
  if res.outcome <> 'used' then raise exception 'used card was reservable: %', res.outcome; end if;
  -- A spent card is never re-credited by a release (only reserved rows are released).
  select count(*) into n from public.release_gift_card_reservation(booking_d);
  if n <> 0 then raise exception 'release touched a spent redemption'; end if;
  raise notice 'ok - spend leaves balance 0 and status used; used cards and spent rows stay put';

  raise notice 'ALL GIFT CARD SELF-TESTS PASSED';
  -- Outside every handler on purpose: aborts the block so the database rolls
  -- back everything above, whichever client ran it.
  raise exception 'SELFTEST PASSED (rolled back on purpose)';
end $$;
