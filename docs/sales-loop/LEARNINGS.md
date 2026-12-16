# Sales loop: learnings

What worked, what didn't, and why. Read at the start of every run; append at the end. Newest at the bottom.

## Known before the first run (2026-12-07)

- Owner removed "Lediga tider i veckan" and the empty-day slot discount the same day it shipped. Discounts on
  slots and a free-times strip are not wanted.
- Owner set the Ge bort-kort to 150 kr and turned the giver reward off.
- Owner asks every customer for a Google review in person; review-request emails and QR codes are not wanted.
- Many bookings are same day (10 of 21 in 120 days were booked less than 24 h ahead), so anything that speeds up
  the decision on mobile matters more than long nurture flows.
- Lumi's teaser bubble shows once per visit after 12 s on price/service pages, 20 s elsewhere.
- A test record in production once raised a false alert in another project. Test locally only.

## Run 1 (2026-12-07, 22:25, right after the 22:00 Ads review)

- Baseline, 30 d, bots excluded: 436 sessions; real bookings 4 (net 4 397 kr after the 11-23 refund), all
  organic/direct; 0 paid. Organic mobile is the only converting segment: 157 sessions → 3 bookings (1.9 %).
  Desktop direct 105 sessions / 0 bookings is probably mostly internal traffic.
- Five "google_ads" sessions in 30 d are `gclid=test-audit-claude` (an earlier session's audit). Exclude
  `gclid like 'test%'` from every paid-traffic count.
- Where mobile visitors drop: 50 of 130 mobile "/" sessions scroll past 55 % (booking zone), only 8 mobile sessions
  in 60 d typed a name, and 4 of those 8 booked. The contact fields are not the leak; getting into the picker is.
- `analytics_events.input` rows exist for every form field with empty values; filter `value <> ''` before treating
  them as "started". `booking-service` is always filled (default).
- Custom dataLayer events never reach GA4 (28 d: only automatic events + form_start 1 + purchase 1, plus a strange
  "All anal" event ×78). Don't plan measurement around `track()` until GTM forwards them. (Fixed 2026-12-08: `trackSiteEvent` sends
  them to GA4 with gtag; GA4 event names from 12-09 on: chat_open, chat_message, callback_request,
  booking_date_selected, ... New site events must use `trackSiteEvent`. "All anal" was the dead GTM container.)
- Script scrolls on the live site need `behavior: 'instant'` (`html` has `scroll-behavior: smooth`), and the preview
  pane runs requestAnimationFrame at ~3 fps, so rAF-based effects show up ~1–2 s late there. Poll `scrollY`, don't
  read it once.
- Never type into the live booking form during audits: it creates a `dropped_visitors` lead.

## Run 2 (2026-12-08, morning)

- The site's Supabase project "rest" (rebwbmzaymjzssvcnhux, org psy) is **not reachable through the Supabase MCP**
  (it lists only agency, digitaltlyft-admin, editoria-web). The loop cannot apply migrations itself; earlier ones
  (0101–0104) were applied by the owner in the SQL Editor. So: ship code that tolerates the missing table, put the
  migration file name under "Only the owner can do", and check next run with `db_query`.
- `db_query`'s `claude_readonly` role sees only tables it was granted, so `information_schema` hides the rest
  (chat_hits, business_leads looked "missing" but exist). New tables the loop must read need
  `grant select … to claude_readonly` in their migration.
- The `gsc_*` MCP tools fail with an SSL error two runs in a row; the CLI (`cli.py gsc-top`) works. Use the CLI.
- Ads 12-07: the whole 60 kr went in 3 evening clicks at ~19 kr (budget-lost IS 75 % after the 19:00 restart).
  A full normal day (12-05) was 7 clicks at 11.5 kr. Judge CPC on full days only.

## Run 3 (2026-12-08, 10:07 scheduled run)

- `funnel_counts` had 0 rows and `analytics_sessions` had none since 23:37 the night before. Not a bug: the
  endpoints answer 400 to a bad body with a browser user agent (curl's UA counts as a bot and gets 204, which looks
  like "tracking off"), runtime logs only show cold starts and crawlers, and Ads had 33 impressions / 0 clicks.
  Tuesday mornings can simply be empty. Test endpoints with a phone UA before calling tracking broken.
- On phones the header shows only the logo and "Meny" (the "Boka" link is in the closed menu), so after the hero
  there was no visible way to book until the form ~9 300 px down. Shipped a sticky "Boka tid · 899 kr" + call bar.
- The site showed struck-through "before" prices (1499/2499/3499 kr) since 2026-09-19, while 899/1899/2599 kr has
  always been the price. That breaks prisinformationslagen 7 a § (a reference price must be the lowest price of
  the last 30 days) and the Floor's "no misleading prices". Lumi also called them "ordinarie". Removed everywhere;
  the hero sticker now says "Fast pris". Check every new price element against this rule.
- Another session worked in the same checkout during the run (GA4 event forwarding, 5d7f582) and its commit swept
  in one of my uncommitted hunks. Commit with explicit paths, pull before writing docs, and expect other sessions to
  edit `docs/sales-loop/` too (it closed ROADMAP 2).
- The unattended run could not start the local preview (`preview_start headpol-local` was refused). Live
  verification after deploy (scroll and tap only) is the fallback.
- A Vercel production build failed with a Turbopack next/font error ("next/font/google queries have exactly one
  entry") on a commit that built fine locally; the deploy 3 minutes earlier was fine. Retry with an empty commit.
- 2026-12-08: the next/font/google Vercel failures (4 that day: 872ddcd, 5d7f582, 1e64a0d, 4662c39) are gone for good:
  fonts are self-hosted in app/fonts via next/font/local. No more empty-commit retries; a font error now is a real bug.

## Run 4 (2026-12-09, 10:07 scheduled run)

- The `gsc_*` MCP tools work again (no SSL error); `gsc_search_analytics` with dimensions query+page and a
  query filter answers page-split questions the CLI can't. Use the MCP first, the CLI as fallback.
- Google spends up to 2x the daily budget on a single day: 12-08 spent 119.79 kr on 60 kr. Report it to the
  owner at the top every time it happens; only lowering the budget can stop it.
- GAQL on search_term_view / ad_group needs a finite date range: `segments.date >= 'X'` alone is refused
  (EXPECTED_FILTERS_ON_DATE_RANGE); use BETWEEN. `ads_campaign_report` for 7 days is ~69 k characters: query with GAQL.
- ROADMAP 7 had been shipped in run 2 without being closed. Grep the code before building a roadmap item.
- A shell heredoc that starts with a bare `cat > file` (no input) hangs the Bash tool for 2 minutes. Edit docs with
  the Edit tool.
- Competitor search: nobody else visibly sells mobile headlight polishing in Stockholm with a fixed price and
  online booking; the organic rivals are DIY kits and directories (Reco.se).

## Run 5 (2026-12-11, scheduled 10:07, started 16:46)

- ChatGPT is a real sales channel: 13 sessions since 11-18 and 1 booking (12-11, Vallentuna page), against ~2 %
  for organic mobile. It strips the referrer and leaves `utm_source=chatgpt.com`, so the funnel counted it as
  direct. Always read `utm_source` as well as the referrer when classifying.
- AI picks deep location pages (Vallentuna, Täby, Järfälla), so a wrong fact there is seen by buyers. The
  Vallentuna description had an invented place ("Oroust"). Generated local copy must be fact-checked.
- The owner can change the Ads account himself from the phone app (paused Search 12-11 09:04). Check
  `change_event` for the owner's own changes first in every Ads review, and never undo them.
- The Bash tool removed the backslashes from regexes inside a node patch heredoc (`\.` became `.`); the reviewer
  caught it. Write code with Write/Edit, never through a shell heredoc.
- A missed day (no run on 12-10) is possible; read two days of Ads data when the last report is older than a day.

## Run 6 (2026-12-13; no run on 12-12)

- One booking is not a channel verdict: the ChatGPT booking that made run 5 call ChatGPT "the best-converting
  source" was cancelled on the job day. Re-check every booking's status before drawing a channel conclusion, and
  read single bookings as anecdotes until a channel has ≥ 3 kept bookings.
- Funnel health check recipe: the built-in browser pane does not run IntersectionObserver (hidden pane), so it
  can't fire `booking_seen`. Playwright MCP at 375 px does (its UA is plain Chrome, not flagged as a bot), but
  `sendBeacon` requests don't show in its network list: check `funnel_counts` for today's row instead. The
  loop's machine IP is not the excluded owner IP, so its visits count: log them under "Own audit visits".
- With the Ads account closed, `ads_search` fails with CUSTOMER_NOT_ENABLED. Don't retry it.
- Location copy: an agent checked ~125 names in 42 pages in ~2 minutes and found 9 real places in the wrong spot
  (no more inventions). Real-but-wrong is the common error in generated local copy: check "is it next to X",
  not just "does X exist".
- Seasonal copy can switch itself off: an ISR page (`revalidate`) re-runs a date check in both the page and
  `generateMetadata`, so time-limited wording needs no follow-up commit.

## Run 7 (2026-12-14)

- Read one real drop-off session end to end before guessing: funnel_counts gave the steps, analytics_events
  (consent given) gave click y-positions and the viewport shrinking to 369 px (keyboard open). That led to
  the booking rules, where the real bugs were: the site promised Saturday (closed in admin, never booked)
  and the time grid hid the 20:00 weekday slot the server offered. Compare `/api/bookings` rules with the
  hours copy every run.
- Hard-coded copy drifts from admin settings. Anything Teo can change in admin (hours, days, prices) should
  be read from the source where the page can; where it can't yet, check it in the legal pass.
- The gsc MCP tools failed again with an SSL error (12-14); the CLI `gsc-top` worked. Try the MCP once, then
  go straight to the CLI.
- `preview_start` for the local build was refused again on an unattended run; verifying with Playwright on
  the live site after the deploy (scroll and read text only) worked and is logged as an audit visit.
- A deploy took ~1 minute after push; polling the live HTML for a new string is the quickest check.

## Run 8 (2026-12-15)

- Look at the screen before waiting for a threshold. ROADMAP 30 was set to wait for ≥ 10 mobile date picks,
  but one Playwright tap at 375 px showed the cause right away: after a weekday date tap the visible grid
  was six crossed-out morning hours with the cookie banner over the open ones. When a funnel step reads 0,
  reproduce it at 375 px the same run (tap only) instead of waiting for volume.
- Fix one screen problem, then look again: after the grid showed only open hours, the second screenshot
  showed all five open times under the cookie banner (every first visit). Fixed with a `data-bottom-overlay`
  marker the reveal scroll respects. Mobile date → time was 0 of 2 real before; read after 10 picks.
- The `claude_readonly` role never had access to chats, callbacks or gift cards: `information_schema` only
  lists tables the role can read. Check grants before planning a "read the chats" angle. Column-level grants
  keep personal text out of reach.
- The Supabase MCP lost project "rest" again (12-15; it was there 12-08). Migrations go to the owner when
  that happens.
- The gsc MCP worked today (no SSL error); the "try the MCP once, then CLI" rule still fits.
- Another session changed the hub's SEO target on 12-14 (bb3b7ff) while ROADMAP 17 was "waiting". Read
  `git log` for files a waiting item depends on and move its judge date.

## Run 9 (2026-12-16)
- Check first screens on a phone, not from memory: run 7 listed /priser as having price + CTA on the first screen; a 375 px screenshot showed no button until y 1368 on the page that gets 40 % of Google clicks. Five more search pages had the same gap.
- A sudden low count (2 real sessions in 24 h) is not a tracking bug when Search Console clicks per day match it (2 on 12-15). Compare GSC daily clicks before probing endpoints.
- Traffic is the bottleneck now: 66 real sessions in 7 d (142 the week before), about 3 Google clicks a day, no bookings since 12-07. Page fixes only pay off on that small flow; the owner-only levers (Google Business Profile posts, Bing Webmaster Tools, a besiktning partner) matter more than ever.
- Content files (lib/content/*.ts) are CRLF: a node patch that inserts \n lines and matches imports with \n fails silently. Normalise to the file`s line ending.
- The gsc MCP failed with SSL again (12-16); the CLI worked first time.
