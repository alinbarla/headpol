-- Business quote requests (2026-12-08, round 2 agent B).
--
-- The /foretag form (car dealers, rental firms, taxi and service fleets) lands
-- in the existing Callbacks inbox as callback_requests rows with
-- source = 'business'. This adds the fields that form collects and allows the
-- new source value. Existing rows are not touched.
--
-- Idempotent: every column is "add column if not exists", every constraint is
-- dropped (if present) and added again. The table stays service-role only
-- (RLS on, no policies, nothing granted to anon/authenticated), as created in
-- 202612080001_sales_tools.sql.
--
-- Apply BEFORE deploying the code that reads these columns (admin Callbacks
-- selects them).

begin;
set local lock_timeout = '5s';

alter table public.callback_requests
  add column if not exists company text,
  add column if not exists email text,
  add column if not exists fleet_size integer,
  add column if not exists message text;

-- Length / range checks, named so a re-run replaces them instead of stacking.
alter table public.callback_requests
  drop constraint if exists callback_requests_company_check;
alter table public.callback_requests
  add constraint callback_requests_company_check
    check (char_length(company) <= 160);

alter table public.callback_requests
  drop constraint if exists callback_requests_email_check;
alter table public.callback_requests
  add constraint callback_requests_email_check
    check (char_length(email) <= 200);

alter table public.callback_requests
  drop constraint if exists callback_requests_fleet_size_check;
alter table public.callback_requests
  add constraint callback_requests_fleet_size_check
    check (fleet_size between 1 and 10000);

alter table public.callback_requests
  drop constraint if exists callback_requests_message_check;
alter table public.callback_requests
  add constraint callback_requests_message_check
    check (char_length(message) <= 1500);

-- The source check was created inline (auto-named callback_requests_source_check,
-- confirmed on production 2026-12-07). Widen it to the business form.
alter table public.callback_requests
  drop constraint if exists callback_requests_source_check;
alter table public.callback_requests
  add constraint callback_requests_source_check
    check (source in ('site', 'chat', 'business'));

-- A business request always names the company.
alter table public.callback_requests
  drop constraint if exists callback_requests_business_company_check;
alter table public.callback_requests
  add constraint callback_requests_business_company_check
    check (source <> 'business' or company is not null);

-- Admin filter "Business" (source = 'business', newest first).
create index if not exists callback_requests_source_created_idx
  on public.callback_requests (source, created_at desc);

-- Unchanged access model, restated so a re-run can never widen it.
alter table public.callback_requests enable row level security;
revoke all on table public.callback_requests from anon, authenticated, public;

comment on table public.callback_requests is
  'Ring mig upp requests (site, chat) and business quote requests (/foretag). Service role only via the app.';
comment on column public.callback_requests.company is
  'Business requests: company name.';
comment on column public.callback_requests.email is
  'Business requests: contact email.';
comment on column public.callback_requests.fleet_size is
  'Business requests: number of cars the visitor gave.';
comment on column public.callback_requests.message is
  'Business requests: free-text message from the visitor.';

commit;

notify pgrst, 'reload schema';
