-- Cookieless booking-funnel counters (2026-12-08, sales loop roadmap item 1).
--
-- One row per Stockholm day x page x device x channel x step with a plain
-- count. No visitor id, no IP, no cookie: the counts can be kept without
-- Analys consent (same basis as the cookieless visit counts in the privacy
-- policy). Steps: booking_seen, date_picked, time_picked, details_started,
-- submit_clicked, phone_clicked, plus the other ways to buy: chat_opened,
-- chat_message_sent, callback_sent, giftcard_requested, quote_sent.
--
-- Abuse guard: at most 150 distinct pages a day; any further page is counted
-- as 'other', so made-up paths cannot grow the table without bound.
--
-- Additive and idempotent. The site tolerates the table and function missing
-- (the counter call fails quietly).

begin;
set local lock_timeout = '5s';

create table if not exists public.funnel_counts (
  day date not null,
  page text not null check (page = 'other' or page ~ '^/[a-z0-9/-]{0,79}$'),
  device text not null check (device in ('mobile', 'tablet', 'desktop')),
  channel text not null check (channel in ('google_ads', 'organic_search', 'referral', 'direct')),
  step text not null check (step in (
    'booking_seen', 'date_picked', 'time_picked', 'details_started', 'submit_clicked',
    'phone_clicked', 'chat_opened', 'chat_message_sent', 'callback_sent',
    'giftcard_requested', 'quote_sent'
  )),
  n integer not null default 0 check (n >= 0),
  primary key (day, page, device, channel, step)
);

comment on table public.funnel_counts is
  'Aggregate booking-funnel step counts per day, page, device and channel. No personal data.';

alter table public.funnel_counts enable row level security;
-- No policies: only the service role (server) reads and writes.
revoke all on public.funnel_counts from anon, authenticated;

create or replace function public.increment_funnel_count(
  p_page text, p_device text, p_channel text, p_step text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'Europe/Stockholm')::date;
  v_page text := p_page;
begin
  if not exists (select 1 from public.funnel_counts where day = v_day and page = v_page)
     and (select count(distinct page) from public.funnel_counts where day = v_day) >= 150 then
    v_page := 'other';
  end if;

  insert into public.funnel_counts (day, page, device, channel, step, n)
  values (v_day, v_page, p_device, p_channel, p_step, 1)
  on conflict (day, page, device, channel, step)
  do update set n = public.funnel_counts.n + 1;
end;
$$;

revoke all on function public.increment_funnel_count(text, text, text, text) from public, anon, authenticated;
grant execute on function public.increment_funnel_count(text, text, text, text) to service_role;

-- The sales loop reads the counts through the read-only login.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'claude_readonly') then
    grant select on public.funnel_counts to claude_readonly;
  end if;
end $$;

commit;

notify pgrst, 'reload schema';
