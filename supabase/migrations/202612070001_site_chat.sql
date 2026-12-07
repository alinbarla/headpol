-- Website chat (AI receptionist + handover to Teo) and admin web push.
-- Ported from the digitaltlyft chat ("Digly"). Every table is service-role only:
-- RLS on with no policies, and nothing granted to anon/authenticated.

create table if not exists public.chat_visitors (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{22,64}$'),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  name text check (char_length(name) <= 120),
  email text check (char_length(email) <= 200),
  phone text check (char_length(phone) <= 40),
  car text check (char_length(car) <= 120),
  ip_hash text,
  locale text
);

create table if not exists public.chats (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{22,64}$'),
  visitor_id text not null references public.chat_visitors(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status text not null default 'ai' check (status in ('ai', 'waiting', 'human', 'closed')),
  handoff_at timestamptz,
  handoff_reason text,
  summary text check (char_length(summary) <= 600),
  page text check (char_length(page) <= 300),
  locale text,
  last_visitor_at timestamptz,
  admin_seen_at timestamptz,
  pushed_at timestamptz,
  repush_at timestamptz,
  team_typing_until timestamptz,
  booking_suggested_at timestamptz,
  analytics_session_id text
);

create index if not exists chats_status_updated_idx on public.chats (status, updated_at desc);
create index if not exists chats_visitor_idx on public.chats (visitor_id, created_at desc);

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  chat_id text not null references public.chats(id) on delete cascade,
  created_at timestamptz not null default now(),
  role text not null check (role in ('visitor', 'ai', 'team', 'system')),
  text text not null check (char_length(text) between 1 and 8000),
  meta jsonb not null default '{}'::jsonb
);

create index if not exists chat_messages_chat_idx on public.chat_messages (chat_id, id);

-- Rate-limit ledger (kept two days).
create table if not exists public.chat_hits (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  visitor_id text,
  ip_hash text,
  kind text not null
);

create index if not exists chat_hits_ip_idx on public.chat_hits (ip_hash, created_at desc);
create index if not exists chat_hits_visitor_idx on public.chat_hits (visitor_id, created_at desc);

-- AI spend: a reservation before each call, settled with the real cost after.
create table if not exists public.chat_spend (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  month text not null,
  usd numeric(10, 5) not null check (usd >= 0),
  state text not null default 'reserved' check (state in ('reserved', 'settled', 'released')),
  ip_hash text
);

create index if not exists chat_spend_month_idx on public.chat_spend (month, created_at desc);

create table if not exists public.push_subscriptions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  keys jsonb not null,
  ua text,
  last_ok_at timestamptz
);

alter table public.chat_visitors enable row level security;
alter table public.chats enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_hits enable row level security;
alter table public.chat_spend enable row level security;
alter table public.push_subscriptions enable row level security;

revoke all on public.chat_visitors, public.chats, public.chat_messages, public.chat_hits,
  public.chat_spend, public.push_subscriptions from anon, authenticated;

-- One atomic step: record the hit and say whether it is over a limit.
-- Limits: per visitor 20 / 10 min and 100 / day; per IP 60 / hour;
-- new chats and "talk to a person" 10 / hour per IP.
create or replace function public.chat_gate(p_visitor text, p_ip text, p_kind text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_10m int;
  v_day int;
  ip_hour int;
  ip_new int;
begin
  perform pg_advisory_xact_lock(hashtext(coalesce(p_ip, '') || '|chat'));

  select count(*) into v_10m from chat_hits
    where visitor_id = p_visitor and created_at > now() - interval '10 minutes';
  select count(*) into v_day from chat_hits
    where visitor_id = p_visitor and created_at > now() - interval '1 day';
  select count(*) into ip_hour from chat_hits
    where ip_hash = p_ip and created_at > now() - interval '1 hour';
  select count(*) into ip_new from chat_hits
    where ip_hash = p_ip and kind in ('new', 'human') and created_at > now() - interval '1 hour';

  if v_10m >= 20 or v_day >= 100 or ip_hour >= 60 then
    return 'rate';
  end if;
  if p_kind in ('new', 'human') and ip_new >= 10 then
    return 'rate';
  end if;

  insert into chat_hits (visitor_id, ip_hash, kind) values (p_visitor, p_ip, p_kind);
  return 'ok';
end;
$$;

-- Reserve an upper bound of one reply's cost against the monthly cap, an
-- hourly ceiling (10% of the cap) and a per-IP daily answer limit.
-- Returns the reservation id, or null when any limit would be passed.
create or replace function public.chat_reserve(
  p_month text,
  p_usd numeric,
  p_cap numeric,
  p_ip text,
  p_ip_day_max int
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  month_total numeric;
  hour_total numeric;
  ip_day int;
  new_id bigint;
begin
  perform pg_advisory_xact_lock(hashtext('chat_spend'));

  select coalesce(sum(usd), 0) into month_total from chat_spend
    where month = p_month and state in ('reserved', 'settled');
  if month_total + p_usd > p_cap then
    return null;
  end if;

  select coalesce(sum(usd), 0) into hour_total from chat_spend
    where created_at > now() - interval '1 hour' and state in ('reserved', 'settled');
  if hour_total + p_usd > p_cap * 0.1 then
    return null;
  end if;

  select count(*) into ip_day from chat_spend
    where ip_hash = p_ip and created_at > now() - interval '1 day' and state in ('reserved', 'settled');
  if ip_day >= p_ip_day_max then
    return null;
  end if;

  insert into chat_spend (month, usd, ip_hash) values (p_month, p_usd, p_ip)
    returning id into new_id;
  return new_id;
end;
$$;

revoke all on function public.chat_gate(text, text, text) from public, anon, authenticated;
revoke all on function public.chat_reserve(text, numeric, numeric, text, int) from public, anon, authenticated;
grant execute on function public.chat_gate(text, text, text) to service_role;
grant execute on function public.chat_reserve(text, numeric, numeric, text, int) to service_role;
