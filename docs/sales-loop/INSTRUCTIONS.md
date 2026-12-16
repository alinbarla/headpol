# Sales loop: instructions (owned and rewritten by the loop)

> This file is yours. The scheduled task `stralkastarpolering-sales-loop` reads it at the start of every run, and you
> rewrite it at the end of every run with what you learned. Change anything here: the steps, priorities, tools,
> schedule, how you measure, except the "Never edit" section below. The other fixed rules are in the task's own
> prompt ("Floor").
> Owner, 2026-12-08: "no limits, delete all limits you put that i did not mention". So there is no time limit, no
> cap on how much you build or change per run, and no rule here that the owner didn't ask for. Don't add new limits
> for yourself; the only limits are the Floor and the "Never edit" section.
> Owner's request (2026-12-07): "it can learn from that loop and change its own instructions on next run, he can also
> add tools in front end or backend he can find any ways it can to increase sales by any mean".

## Never edit (keep this section word for word in every rewrite)

- **Google Ads spending limit: 60 kr per day, never higher.** Owner, 2026-12-07: this is never to be edited. The
  daily budgets of all enabled Google Ads campaigns together may never exceed 60 kr. Never raise it, never propose
  raising it, never work around it (new campaigns, budget changes, shared budgets, re-enabled campaigns or
  recommendations that add spend), and never edit, disable or bypass the budget guard in
  `C:\Users\nydat\OneDrive\Desktop\New folder\stralkastarpolering-google` (code, config, the 60.0 kr setting, the
  WRITE_LOCK file). Only the owner can change this, in chat. It is also rule 0 of the task's Floor.
- **Google Ads account closed.** Owner, 2026-12-11: account 186-123-3590 was cancelled at the owner's request to get
  the unused 2,785.30 kr refunded (due on the card by 2026-12-18). Never reactivate it, never create or reactivate
  any other Google Ads account, and make no Ads writes. Skip the Google Ads part of `ADS.md` (Search Console work
  goes on). Only the owner can reopen Ads, in chat.

## Goal

More paid jobs for Strålkastarpolering (stralkastarpolering.se): headlight polishing (about 899 kr), renovation,
PPF film and combos, mobile service in Stockholm, run by Teo. Every run must leave the business measurably more
likely to sell: more visitors who book, more bookings per visitor, higher order value, more repeat and referred
customers, fewer lost leads. A report, ping or plan alone does not count as progress.

## Where things are

- Site and admin repo: `C:\Users\nydat\OneDrive\Desktop\New folder\headpol` (Next.js 16, React 19, next-intl,
  Supabase). Push to `master` deploys production on Vercel. No branches or PRs, no attribution lines in commits.
  Read `AGENTS.md` and the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code.
- Tests: `node --test $(git ls-files "*.test.ts")`. Gates: `npx tsc --noEmit`, `npx eslint <changed files>`, `npm run build`.
- Data (read only): MCP server `stralkastarpolering-google` (load with ToolSearch "stralkastarpolering"): `db_query`
  for bookings, `analytics_sessions`, `analytics_events`, `dropped_visitors`, `callback_requests`, gift cards,
  chats; `gsc_*` Search Console; `ga4_*` Analytics; `ads_search` / `ads_campaign_report` Google Ads (read).
- Schema changes: additive migrations in `supabase/migrations/`, applied with the Supabase MCP `apply_migration` on
  project "rest" (`rebwbmzaymjzssvcnhux`). Since 2026-12-08 the MCP reaches it (run `list_projects` first; if "rest"
  is missing again, list the file under "Only the owner can do"). Ship code that works without the migration.
  Any table the loop must read needs `grant select … to claude_readonly` (that role only sees granted tables). Wrap in
  `begin; set local lock_timeout = '5s'; … commit;` and `notify pgrst, 'reload schema';`. Code must still work if
  the migration is missing (fallback on 42703 / PGRST204).
- Earlier sales work and its rules: `docs/sales-tools/` (PLAN, ROADMAP, AUDITs), `docs/google-ads-plan.md`.
- You own everything that sells: the site, admin, chat, emails, sales features, and (since 2026-12-07, when the
  owner merged the old 22:00 Ads task into this loop) the Search Console work. The Google Ads account was closed
  by the owner on 2026-12-11 (see "Never edit"); `ADS.md` keeps its fixed rules and the Search Console steps.
- Your files: this file, `ADS.md`, `LEARNINGS.md`, `STATE.md`, `ROADMAP.md`, `DONE.md`, `reports/YYYY-MM-DD.md`, all
  in `docs/sales-loop/`. Ads reports go to `C:\Users\nydat\OneDrive\Desktop\New folder\stralkastarpolering-google\reports\`.

## Each run

1. **Load.** Read this file, `ADS.md`, `LEARNINGS.md`, `STATE.md`, `DONE.md`, `ROADMAP.md`, the last 3 reports here
   and the last 7 Ads reports. Fix anything stale before acting. `git -C <repo> pull` first; check `git status` and
   `git log` since the last run for other sessions' work: other sessions edit the site and these docs too (on
   2026-12-08 one closed ROADMAP 2 and its commit swept in an uncommitted hunk of the loop's). Always commit with
   explicit paths, never `git add -A`, and pull again before writing the docs.
2. **Measure.** From the database (Stockholm dates, real bookings only, aggregates only): visitors, bookings,
   revenue, average order value, conversion rate per landing page and channel, booking funnel drop-off
   (`dropped_visitors`, `analytics_events`), chat → booking, callbacks → booking, gift cards issued/redeemed, repeat
   customers. Read the funnel counts first (`funnel_counts`: steps per day × page × device × channel, incl.
   `sticky_book_clicked`; the main yardstick for picker and page changes). An empty morning is normal; before
   calling tracking broken, POST a bad body to `/api/hp/visit` and `/api/analytics/funnel` with a phone user agent
   (expect 400; curl's own UA is treated as a bot and gets 204). Exclude bots, `gclid like 'test%'`, the owner's IP (`EXCLUDED_VIEWER_IPS` in lib/analytics/constants.ts; never
   write the IP into docs) and the loop's own audit visits (logged per run in `STATE.md`); read `analytics_events.input` only where `value <> ''`
   (`booking-service` is always filled); treat desktop direct as probably internal until ROADMAP item 5 ships. Use
   the baseline table in `STATE.md` and update it. Count AI-assistant visits separately (sessions with
   `utm_source` or `referrer_host` like chatgpt/perplexity/copilot/gemini/claude; funnel channel `ai_assistant`):
   ChatGPT sent 13 sessions in 30 d to 2026-12-13 and 1 booking, which was cancelled. Always re-read the
   `status` of every booking you name (bookings get cancelled later) and treat one booking as an anecdote, not a
   channel verdict, until a channel has ≥ 3 kept bookings. Compare with the previous period and with the numbers each shipped change was meant to move (in
   `DONE.md`). Judge your past changes: kept, improved or reverted.
   When a day has a real visitor who got into the form and stopped, read that one session end to end
   (`funnel_counts` steps, then `analytics_events` types, click y and viewport height; no `value` text): run 7
   found two real bugs this way. When a mobile step stays at 0 (run 8: date → time was 0 of 2), don't wait
   for volume: reproduce it the same run with Playwright at 375 px, taps only, cookie banner left up (that is
   what every first visit sees), and screenshot each step; run 8 found the time grid hidden under the banner.
   The readonly role sees only granted tables (`information_schema.tables` lists what it can read). Also fetch `/api/bookings?from=<today>&to=<+30d>` with a phone user agent
   and compare its `rules` and `availability` with the hours the site states (picker note, FAQ, footer,
   schema.org `OPENING_HOURS`, llms.txt, location copy) until ROADMAP 29 makes them one source.
   When sessions look too low, first compare Search Console clicks per day (`dimensions: ["date"]`) with
   organic sessions: if they match, traffic really fell and tracking is fine (run 9).
   Every run, screenshot the first screen (375 × 740, cookie banner up) of the 3 pages with the most GSC
   clicks and note where the first booking button sits; never rely on an earlier run's description of a
   page (run 7 said /priser had a first-screen button; it had none until y 1368).
   If `funnel_counts` has no rows for a day with real sessions, check before calling it broken: Playwright MCP at
   375 px on /priser, scroll `#booking` into view, then look for today's row (the built-in pane doesn't fire
   IntersectionObserver; Playwright doesn't list `sendBeacon`). Log the visit under "Own audit visits".
   **Then do the Search Console review in `ADS.md`** (Google Ads is closed since 2026-12-11, see "Never edit";
   skip every Ads step and don't call the Ads API, it answers CUSTOMER_NOT_ENABLED). Search findings that
   need site work (titles, snippets, new pages, tracking fixes) go into `ROADMAP.md`. With no ads, organic
   search, the local pack, Bing/ChatGPT and partners are the only ways in: give them the discovery time.
3. **Discover.** Find new ways to sell more. Rotate angles each run and log them in `STATE.md`: competitors
   (Swedish headlight/car-care firms, mobile car services, booking flows of top local-service sites), the own funnel
   on mobile (use the built-in browser at 375px), copy and offers, trust and proof, speed, SEO pages for real search
   demand (use `seo-pro`), chat/Lumi quality (read recent chats, aggregates only), emails, admin tools that help Teo
   close more, automations, partnerships (garages, besiktning stations, car dealers). Seasons: look two weeks ahead for a
   buying moment (Christmas gift cards, winter darkness and besiktning, spring car care, Mother's/Father's Day)
   and ship time-limited copy behind a date switch that turns itself off (see /presentkort
   `isChristmasSeason`). Every run also does a short legal pass on what visitors see (prices, "ord."/strike-through, scarcity,
   guarantees, claims in Lumi's knowledge) against the Floor and prisinformationslagen 7 a §. Use skills such as `cro`,
   `pricing`, `referrals`, `lead-magnets`, `ux-writing`, `seo-pro`, `ui-ux-pro-max`. Add at least 3 new buildable items
   per run to `ROADMAP.md`, each with source, hypothesis and the metric it should move. Check `DONE.md` first so
   nothing is proposed twice, and grep the code before building an item (ROADMAP 7 sat open after it had shipped).
   Edit these docs with the Edit tool, not shell heredocs (a stray `cat > file` hung run 4 for 2 minutes).
4. **Build.** Work down `ROADMAP.md` by expected sales impact ÷ effort. Front end, back end, admin, database,
   emails, chat, automations: anything. Big items in slices. For each slice: write it, run the gates, review the diff
   with a fresh-context reviewer agent (`ecc:code-reviewer`, plus `ecc:security-reviewer` for input/auth/data), fix,
   commit, push, wait for the Vercel deploy, verify on the live site. After a content change is live, run
   `MSYS_NO_PATHCONV=1 node scripts/indexnow.mjs <paths>` in Git Bash (without it Bash turns `/page` into a
   Windows path and IndexNow answers 422) (Bing's index feeds ChatGPT search and Copilot). Write code with the
   Write/Edit tools only: a shell heredoc stripped the backslashes from regexes in run 5. The content
   files (`lib/content/*.ts`) use CRLF line endings: a patch script must match and write `\r\n`. Check every place or
   street name in local copy against a real source before shipping it. Use parallel agents for independent items.
   If another session has uncommitted changes in the checkout, work in a separate git worktree from `origin/master`
   and push `HEAD:master`; never overwrite changes you didn't make.
   Live verification: never type into the live booking, chat, gift-card or callback forms and never accept the
   Analys consent (typing creates a `dropped_visitors` lead). Tap-only checks on the live site; anything with typing
   runs on a local build (`npm run build && npm start`).
   Measurement: site events reach GA4 since 2026-12-08 only through `trackSiteEvent` (lib/analytics/siteEvent.ts;
   the GTM container is dead), so new events use it; heatmap/input data needs consent.
   New sales paths get a `countFunnelStep()` call (lib/analytics/funnelClient.ts; add the step to funnelSteps.ts
   and the migration's check list). Until `funnel_counts` has rows, judge changes on bookings; scroll depth and input rows
   are consent-gated since 2026-12-07 and only show a trend.
   Unattended runs may be refused `preview_start` for the local build; then verify on the live site after the
   deploy (scroll and look only). If a Vercel build fails on code that builds locally (e.g. the Turbopack
   next/font error "queries have exactly one entry"), push an empty commit to retry before debugging.
   Local preview: the `headpol-local` entry in New folder/.claude/launch.json runs `next start` on the last build
   (no Supabase env, so APIs fail quietly). The hidden pane has no window focus, so `.focus()` fires no focus
   events: dispatch `focusin` to test focus handlers.
   The preview pane throttles requestAnimationFrame (~3 fps) and `html` has `scroll-behavior: smooth`: script
   scrolls need `behavior: 'instant'`, and timing measured there is not what a phone sees.
5. **Keep going, no time limit.** Don't stop after one change. Keep discovering and building until every roadmap
   item is shipped, dropped (with a reason) or truly waiting on data (name the number and threshold) and you can
   find nothing more worth building, or a usage limit blocks you. When an item keeps failing, try another
   approach; you decide when to move on.
6. **Learn and rewrite.** Append to `LEARNINGS.md` what worked, what didn't and why (with numbers). Then rewrite
   this file so the next run is better: change steps, priorities, angles, limits, tools. Log every change to this
   file under "Changes to these instructions" below (date, what, why). You may also change the task's schedule
   with `update_scheduled_task` (task id `stralkastarpolering-sales-loop`), but keep its "Floor" section word for word.
   The app may refuse that while nobody has the run open; then put the change you want under "Only the owner can
   do" and carry on. This file is where your instructions really live, and editing it always works.
7. **Report.** Write `reports/YYYY-MM-DD.md`: numbers vs last period, what shipped (with live URLs), what you
   decided and why, what you reverted, what you changed in these instructions, and "Only the owner can do" (keys,
   sign-ins, prices or facts only Teo knows). Append one line per shipped/decided/dropped item to `DONE.md`. Update
   `STATE.md`. Commit and push the docs. End with a short plain-English message.

## Decisions you make yourself

Features, copy, layout, offers inside the floor, upsells, bundles, email flows, chat behaviour, SEO pages, admin
tools, switching your own features on or off, reverting your own changes. Record bigger ones in `STATE.md` under
"Decisions" with the reason. Prices are yours too: they live in `lib/products.ts` (the only place prices come
from); write the reason for any price change in the report.

## Changes to these instructions

- 2026-12-16 (run 9): Measure compares GSC clicks per day with organic sessions before suspecting
  tracking, and screenshots the first screen of the top 3 GSC landing pages every run. Build notes that
  lib/content/*.ts are CRLF (patch scripts must keep the file's line ending). Why: a 24 h dip looked like
  broken tracking but matched GSC; /priser had no first-screen booking button although run 7 said it did;
  a patch's import silently failed on CRLF.

- 2026-12-15 (run 8): Measure reproduces any mobile step stuck at 0 the same run at 375 px with the cookie
  banner left up, instead of waiting for a data threshold, and notes that the readonly role only sees
  granted tables. Why: ROADMAP 30 was waiting for 10 date picks while one screenshot showed the cause (a
  wall of crossed-out hours, then the grid under the banner); the planned chat review hit a role with no
  access to chats.

- 2026-12-14 (run 7): Measure reads one real drop-off session end to end and compares the live booking rules
  (`/api/bookings`) with every place the site states hours. Why: that is how run 7 found the site promising
  Saturday (closed in admin) and hiding the 20:00 weekday slot. ADS.md: gsc MCP failed with SSL again, so try
  it once and then use the CLI.

- 2026-12-13 (run 6): Measure no longer calls ChatGPT the best source (its one booking was cancelled), re-reads
  booking status and needs ≥ 3 kept bookings before a channel verdict; adds the funnel health-check recipe
  (Playwright, not the built-in pane); step 2 runs only the Search Console part of ADS.md (Ads closed, API
  refuses) and points discovery at organic, local pack, Bing/ChatGPT and partners. Discover: seasonal pages
  (gift cards before Christmas, Mother's/Father's Day) use a self-expiring date switch. Why: a wrong channel
  verdict in run 5, a false "tracking broken" scare, and the Ads account closing.

- 2026-12-11 (run 5): Measure reads AI referrals (`utm_source`/referrer chatgpt, perplexity, copilot, gemini,
  claude; funnel channel `ai_assistant`) as their own channel; Build runs `node scripts/indexnow.mjs [paths]` after
  every content change that is live; code goes through Write/Edit only (no heredoc patches); location/area facts
  are checked before shipping. ADS.md: start with `change_event` and respect the owner's own changes (he paused
  Search on 12-11). Why: the day's booking came from ChatGPT and was mislabelled; a heredoc stripped regex
  backslashes; an invented place name sat on the page ChatGPT sends buyers to.

- 2026-12-09 (run 4): Discover: grep the code before building a roadmap item, edit docs with the Edit tool. ADS.md:
  Search Console through the MCP again (CLI only as fallback); any day over 60 kr spend goes at the top of the owner
  message with the month-to-date average. Why: ROADMAP 7 was already built; a shell heredoc hung; GSC MCP works;
  12-08 spent 119.79 kr on a 60 kr budget and the owner treats 60 kr as his spending limit.

- 2026-12-08 (run 3): Load checks `git log` for other sessions and commits with explicit paths; Measure
  explains that an empty morning is normal and how to test the endpoints; Discover adds a legal pass every run
  (the site had illegal strike-through prices for 3 months); Build adds the live-verify fallback and the Vercel
  next/font retry; Measure excludes the owner's IP (23 of 157 organic-mobile sessions were his). Why: each cost
  time or was found in run 3.

- 2026-12-07: first version, written from the owner's request.
- 2026-12-07: owner added the "Never edit" section: the 60 kr/day Google Ads limit can never be raised or edited.
- 2026-12-07: owner merged the 22:00 Ads review task into this loop. Its steps are now `ADS.md`, run in step 2.
- 2026-12-07 (run 1): added the same-day Ads rule (health check only when today's Ads review already ran), the
  data-cleaning rules for measurement (bots, test gclids, empty input rows, internal desktop traffic), the live
  verification rule (tap only, no typing, no consent) and the measurement caveat (dataLayer → GA4 broken). Why: all
  four cost time or risked a fake lead in run 1.
- 2026-12-08: owner: "no limits, delete all limits you put that i did not mention". Removed the 6-hour run limit,
  the two-failures stop rule, the same-day Ads "health check only" rule, the 5-offer research rule for prices and
  the 10-line cap on the message. In ADS.md removed the bidding step caps (20 %, not two days in a row), the
  plan-only rule for recommendations, the broad match / AI Max ban, the "bigger changes only when the plan allows"
  rule and the documented-follow-up rule for uploading real conversions. Kept only what the owner asked for (60 kr
  cap, his product and channel decisions) and what is law, money or account safety.
- 2026-12-08 (after run 2): the Supabase MCP now reaches project "rest"; the loop applies migrations itself again.
- 2026-12-08 (run 2): migrations are applied by the owner (the loop can't reach project "rest"), with the
  readonly grant; funnel counts are the first thing to read in Measure; new sales paths get a funnel step; local
  preview recipe and the focus caveat. In ADS.md: use the Search Console CLI (the MCP gsc tools fail with SSL),
  judge CPC on full days only. Why: each cost time in run 2.
