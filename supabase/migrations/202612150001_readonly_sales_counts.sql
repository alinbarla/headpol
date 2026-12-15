-- Sales loop run 8 (2026-12-15): let the read-only reporting role count chats,
-- callbacks and gift cards (chat → booking, callback → booking, cards issued /
-- redeemed) without seeing any personal data. Column-level grants only: no
-- names, phones, emails, message text, summaries, notes or codes.
-- Additive and idempotent. Safe to run in the SQL Editor of project "rest".
begin;
set local lock_timeout = '5s';

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'claude_readonly') then
    grant select (id, created_at, status, handoff_at, page, locale,
                  booking_suggested_at, analytics_session_id)
      on public.chats to claude_readonly;
    grant select (id, chat_id, created_at, role) on public.chat_messages to claude_readonly;
    grant select (id, created_at, preferred_time, page, source, status, handled_at)
      on public.callback_requests to claude_readonly;
    grant select (id, kind, status, value_ore, balance_ore, source_booking_id, created_at)
      on public.gift_cards to claude_readonly;
  end if;
end $$;

commit;
notify pgrst, 'reload schema';
