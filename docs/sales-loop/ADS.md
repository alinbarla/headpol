# Sales loop: Google Ads and search review (part of every run)

> **Since 2026-12-11 only the Search Console part runs** (Analysis step 8, step 9 for organic, step 10 without
> Ads). The owner closed the Ads account (see INSTRUCTIONS "Never edit"); `ads_search` answers
> CUSTOMER_NOT_ENABLED, so don't call the Ads tools and write no Ads report. Everything below about Ads stays
> as the record and for the day the owner reopens Ads in chat. Search Console notes go in the sales report.

> Merged into the sales loop on 2026-12-07 at the owner's request ("merge them into one"). Until then this was the
> separate 22:00 task `stralkastarpolering-daily-ads-review`. You own this file like INSTRUCTIONS.md and may improve
> it, except the fixed rules here, which repeat the task's Floor: the 60 kr/day limit, account 526-863-6896, the
> hard limits. Owner, 2026-12-08: "no limits" beyond those: inside 60 kr/day every Ads decision is yours (bidding,
> keywords, match types, recommendations, campaigns, AI features), using current Google Ads best practice. Load the `google-ads-expert` skill at the start of this part and use `seo-pro` for Search Console.

## Fixed (keep word for word)

- **The daily budgets of all enabled campaigns together never exceed 60 kr.** Never raise it, never propose raising
  it, never work around it, never edit the budget guard. Lowering is always fine. (Floor rule 0.)
- Never touch account 526-863-6896. Never change billing, users or account links.
- Stop and report (change nothing more) on: "Confirm it's you", sign-in or 2-step verification, new terms or
  agreements, anything about billing or payment, account suspension.
- Never place test bookings or test conversions, never click the ads, never visit the site with a made-up gclid.
- Conversions you upload or adjust must come from real bookings only.
- Never suggest review-request emails or review QR codes (the owner asks every customer in person).

## Accounts and sources of truth

- Google Ads 186-123-3590 (SEK). Search campaign 24590193252, live since 2026-12-04. The old Performance Max
  campaign is paused. Primary conversion "Bokning (webb)" (booking confirmation page, order ID = booking ID); call
  conversions too.
- Search Console `sc-domain:stralkastarpolering.se`; GA4 through the same tools.
- The site's Supabase database (read only): the business truth that Google's numbers are checked against.
- Read every run: `docs/google-ads-plan.md` (history, §7 follow-ups, §8 fixes; its old rules such as A2 #8 and
  A2 #16 are guidance you may change, not limits), `docs/google-ads-search-build.json`, the audit reports in `docs/`, and the last 7 reports
  in `C:\Users\nydat\OneDrive\Desktop\New folder\stralkastarpolering-google\reports\`.
- Ad landing pages are in `AD_LANDING_SLUGS` (`lib/content/slugs.ts`). A new ad URL goes there too.

## Tools

1. MCP server `stralkastarpolering-google` (ToolSearch "stralkastarpolering"): `ads_search` (GAQL),
   `ads_campaign_report`, `ads_budget_status`, `ads_list_recommendations`, `ads_add_negative_keywords`,
   `ads_add_keywords`, `ads_set_campaign_status`, `ads_set_campaign_budget`, `ads_mutate`, `ads_apply_recommendations`,
   `ads_dismiss_recommendations`, `gsc_*`, `ga4_*`, `db_status`, `db_schema`, `db_query`. Fallback CLI:
   `& "C:\Users\nydat\AppData\Local\stralkastarpolering-google\venv\Scripts\python.exe" "C:\Users\nydat\OneDrive\Desktop\New folder\stralkastarpolering-google\cli.py" <command>`.
   Every write is a dry run by default: dry-run first, read the result, then repeat with `validate_only=false` /
   `dry_run=false`. Writes are logged in `stralkastarpolering-google/logs/changes.jsonl`. On "No Google token" or an
   auth error, don't sign in: report it and continue. Start the database part with `db_status`; use `db_schema` instead
   of guessing columns; no other way into the database.
2. Browser, only for what the API can't do (Search Console "Request indexing", UI-only settings): Claude in Chrome,
   `list_connected_browsers`, then `select_browser` deviceId 1031a318-3064-48da-a1e0-de6eae5014a6. Never
   f477f28e-cd4d-46c5-a2ec-35cb9adcc2bb. Work in a new tab, close your tabs at the end. Search Console in Chrome only
   as teo@ (`/u/0/`).

## Analysis (yesterday, last 7 and 30 days, vs the previous period)

0. Owner changes first: `change_event` for the last days (client type GOOGLE_ADS_MOBILE_APP / web UI by the
   owner). The owner paused Search himself on 2026-12-11 09:04; never undo his changes (re-enable, re-add,
   restore). Report them and plan around them. If the last Ads report is older than a day, review every missed day.
1. Health: campaign and ad status, policy disapprovals, limited ads/assets, "Bokning (webb)" tracking status, notices.
2. Money: spend per day vs 60 kr (Google may spend up to 2× the budget on one day and evens it out over the
   month; whenever a day is over 60 kr, put the figure and month-to-date average per day at the top of the owner
   message), clicks, CPC, CTR, conversions, cost per conversion, value; impression share lost to budget vs rank.
3. Search terms: add clearly irrelevant ones as negatives (DIY/kits/products, jobs, courses, other services, outside
   the area) at the right level and match type, checked against keywords so you never block a wanted search. Promote
   proven relevant terms to phrase/exact keywords.
4. Keywords: no impressions, low volume, low Quality Score parts, disapprovals.
5. Ads and assets: Ad Strength, replace "Low" assets, at least 2 RSAs per ad group (unless the owner decided
   otherwise in the plan; on 2026-12-07 the owner removed the second Polering RSA, saying "renovering" can mean a
   bathroom and "lyktor" can mean buying new lights, then approved "Polera billyktor i Stockholm" as a headline in
   the remaining RSA; Polering keeps one RSA until the owner says otherwise), sitelinks/callouts/snippets/price assets valid and pointing at the right pages.
6. Bidding: judge CPC and clicks on full days only (a restart or pause day spends the budget in a few hours). Pick the strategy and targets the data supports, as often and as far as you judge right; know the
   learning periods and conversion delay.
7. Recommendations: apply the ones that help, dismiss the rest with a reason. Broad match, AI Max and other AI
   features are your call. (The tools can't switch on auto-apply.)
8. Search Console (28 days vs previous 28; try the MCP `gsc_search_analytics` once (dimensions query+page with
   a query filter splits a query by page; it failed with an SSL error on 2026-12-14 and 2026-12-16 (the `date` dimension call worked once before the error) and worked on 2026-12-15), then go straight to
   the CLI `cli.py gsc-top --dimension page|query --days 28`): top queries/pages, low-CTR pages with many impressions, queries at
   position 5–20 a page could win, indexing and sitemap problems, Core Web Vitals, ad landing pages indexed.
9. Connect them: searches that convert in Ads with no strong organic page and the reverse; landing-page message match.
10. Google vs our data (Stockholm dates, real bookings only, aggregates): bookings and revenue per day and channel;
    paid bookings (gclid / paid channel) vs Google's "Bokning (webb)" conversions with every gap explained (gbraid,
    wbraid and gad_source are not detected as paid, so ad bookings can show as organic/direct); real cost per booking
    and ROAS; `analytics_sessions` vs GA4 sessions vs Ads and Search Console clicks; sessions and bookings per landing
    page; `dropped_visitors` per day and channel. Trust the database for bookings and money, Google for impressions
    and clicks. Fix tracking problems before any bidding change.

## Changes and log

- Make any change you judge will bring more paid jobs: negatives, keywords, ads, assets, bidding, budget split, new
  campaigns, re-enabling PMax, landing pages, tracking. The only money rule is 60 kr/day in total.
- Every campaign or site change for Ads: update `docs/google-ads-plan.md` (the section plus a dated line) and commit
  it with the change. No doc commit on days with no real change.
- Write the Ads report to `C:\Users\nydat\OneDrive\Desktop\New folder\stralkastarpolering-google\reports\YYYY-MM-DD.md`:
  key numbers with comparisons, the "Google vs our data" table with gaps explained, changes (before → after, applied or
  dry run), what you decided not to do and why, what to watch next, anything for the owner. The sales report links it.
