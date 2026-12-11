-- Funnel counters: allow the channel 'ai_assistant' (ChatGPT, Perplexity,
-- Copilot, Gemini, Claude). Sales loop run 5, 2026-12-11: ChatGPT sent 13
-- visits and a booking, but its visits were counted as 'direct' because the
-- assistant strips the referrer and only leaves utm_source=chatgpt.com.
-- Additive: only widens the channel check.

begin;
set local lock_timeout = '5s';

alter table public.funnel_counts drop constraint if exists funnel_counts_channel_check;
alter table public.funnel_counts add constraint funnel_counts_channel_check check (channel in (
  'google_ads', 'organic_search', 'ai_assistant', 'referral', 'direct'
));

commit;

notify pgrst, 'reload schema';
