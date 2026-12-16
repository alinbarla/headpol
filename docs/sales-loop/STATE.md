# Sales loop: state

- Runs so far: 9.
- Last run: 2026-12-16 (run 9). Angle: first screen at 375 px of the pages Google sends people to. /priser
  (40 of 96 GSC clicks in 28 d) had no booking button until y 1368 and the calendar at y 4715; five more
  search pages had the same gap. Shipped b5283f2: a compact offer strip (price, Välj tid, Ring mig upp,
  Ring) under the lead on /priser, /ppf, /polering-ppf, /stralkastarrenovering, /gula-stralkastare,
  /byta-stralkastare-pris. Competitor search again found no mobile fixed-price rival. Supabase MCP still
  has no "rest" project and 202612150001 is still unapplied (no chats/callback/gift-card counts).
  Next angles, in order: chat/Lumi once the grant is applied, ROADMAP 37 if the strip pages still show
  low booking_seen, /priser three-price strip (38), partnerships (27, owner).
- Run 9 numbers (bots, owner IP, test gclids out), 7 d to 2026-12-16 10:20 vs 7 d before: all 66 vs 142.
  Organic mobile 16 (12 visitors) vs 29; organic desktop 8 vs 19; direct desktop 15 vs 42; direct mobile
  12 vs 25; Ads tail 14 vs 25. GSC per day matches (2–4 clicks/day), so tracking is fine: traffic really
  fell. funnel_counts since 12-15: no real rows except organic mobile /priser booking_seen 1 (12-15).
  No bookings since 12-07. Booking rules unchanged (Sat off, Mon–Fri 16–21, Sun 08–20); 12-24, 12-25,
  12-31 and 01-01 still bookable.
- Previous: run 8, 2026-12-15. Angle: chat/Lumi quality was the plan, but the read-only role can't see
  chats, callbacks or gift cards (never granted) and the Supabase MCP lost project "rest" again, so the
  run shipped ROADMAP 32 (details-step callback line, 80bdc67), a column-level grant migration for the
  owner, and ROADMAP 30 early (150d05e: only the day's open hours) after a 375 px tap showed a weekday
  opening on six crossed-out hours. Next angles, in order: chat/Lumi aggregates once the grant is applied, ROADMAP 30 (mobile has
  0 time_picked from 3 date picks since 12-08), competitor booking flows (Reco-listed firms), partnerships.

## Sessions (bots, owner IP, test gclids out), 7 d to 2026-12-15 ~10:30 vs 7 d before
- All 87 vs 122. Organic mobile 21 (17 visitors) vs 27 (19); organic desktop 8 vs 19; direct desktop 21
  vs 37; direct mobile 15 vs 19; Ads tail 21 vs 18 (only 2 gclid sessions after 12-11). No new bookings
  (last kept 12-07). funnel_counts 12-14: real organic mobile /stralkastarpolering seen 1, direct mobile
  /stralkastarpolering seen 1, organic desktop /priser seen 1 (the "/" mobile rows were the loop's);
  12-15 morning: organic mobile /priser seen 1.
- funnel_counts since 12-08 (incl. a few loop rows): mobile seen 15 → date 3 → time 0; desktop seen 12 →
  date 1 → time 1 → submit 1. sticky_book_clicked 2 (1 real).
- Booking rules 12-15 = 12-14 (Saturday off, Mon–Fri 16–21, Sun 08–20): matches the copy.

Run 7 (2026-12-14): Angle: one real drop-off session read end to end (12-13 Södertälje,
  date → details, no time) → booking rules vs site copy (Saturday closed in admin but promised on the
  site; 20:00 weekday slot hidden), first screen of location pages (ROADMAP 23), admin step card (6), last
  place names (21). Next angles, in order: chat/Lumi quality (read recent chats, aggregates), ROADMAP 30/32
  once picks exist, 29 (one source for hours), /priser snippet, partnerships (27, owner), competitor booking
  flows (Reco-listed firms).

Previous:
- Run 6: 2026-12-13. Angle: Ads gone → organic only; seasonal gift cards, guide snippet CTR, location fact
  check, funnel health check.
- Run 5: 2026-12-11 (scheduled 10:07, started 16:46; no run on 12-10).
- Run 5 angle: AI referrals (the day's booking came from ChatGPT) + Ads status (owner paused Search 12-11 09:04).
  Next angles, in order: ROADMAP 21 (location fact check), 23 (AI landing pages at 375 px), chat/Lumi quality,
  /priser copy, partnerships (besiktning, garages).
- Discovery angles used: run 1 = own funnel on mobile at 375 px + measurement audit (DB fields, GA4 events).
  Run 2 = measurement (funnel counters) + Search Console page/query check.
  Run 3 = mobile navigation (no book button after the hero) + copy/offer and legal pass on prices
  (/stralkastarpolering ad landing page, picker, hero sticker).
  Run 4 = Search Console query × page split (head term, "polera strålkastare", DIY queries) + a light competitor
  search (no visible mobile fixed-price rival; Reco.se directory) + legal pass (clean).
  Next angles, in order: ROADMAP 17/18 with `seo-pro`, chat/Lumi quality (read recent chats, aggregates),
  /priser copy, partnerships (besiktning, garages), Reco-listed firms' booking flows.

## funnel_counts so far (real visits; the loop's own 12-08 audit hits removed)

- 12-08: google_ads booking_seen 3 (/stralkastarpolering ×2, /stralkastarpolering-sodertalje), date_picked 1
  (mobile, /stralkastarpolering); organic booking_seen 2 (/priser desktop, /stralkastarpolering-haninge mobile);
  direct desktop /priser 1. sticky_book_clicked: 0 real (the one on /ppf was the loop's test tap).

## Baseline (30 d to 2026-12-07, bots and test gclids excluded)

| Segment | Sessions | Bookings | Conv. |
|---|---|---|---|
| Organic mobile | 157 | 3 | 1.9 % |
| Direct mobile | 88 | 1 | 1.1 % |
| Direct desktop (likely internal) | 105 | 0 | 0 |
| Organic desktop | 35 | 0 | 0 |
| Google Ads (real clicks) | ~18 | 0 | 0 |
| All (incl. 5 test-gclid sessions) | 436 | 4 (net 4 397 kr) | 0.9 % |

Mobile "/" sessions reaching the booking zone (≥55 % scroll): 50 / 130 (30 d). Mobile sessions typing a name
(30 d, same as 60 d): 8, of which 4 booked. Both are consent-gated from 2026-12-07, so later windows see fewer.

## Own audit visits (exclude from counts)

- 2026-12-16 ~09:21 and ~09:25 UTC: Playwright 375 px loads of /priser (two sessions, mobile direct),
  no scroll to #booking, no taps, no typing, banner untouched. In-page fetch() of /ppf, /polering-ppf,
  /gula-stralkastare, /byta-stralkastare-pris, /stralkastarrenovering (HTML only). Curl (bot UA) polls.

- 2026-12-15 ~09:24 UTC: Playwright 375 px on /priser, scrolled to #booking, tapped Wed 16 Dec (adds
  booking_seen + date_picked, mobile direct /priser, 12-15). No time tapped, no typing, banner untouched.
  Same check three more times (~09:27 before the deploy, ~09:28 after 150d05e, ~09:31 after 59debe1): each
  adds booking_seen + date_picked, mobile direct /priser, 12-15 (4 of each in total from the loop today).
  Plus curl (bot) on /api/bookings and "/".

- 2026-12-14 ~09:29 UTC: Playwright at 375 px, scroll only, no taps/typing/consent: /stralkastarpolering-vallentuna
  (one session) and "/" scrolled to #booking (one session; adds booking_seen mobile direct "/" on 12-14).
  ~09:36 UTC: "/" again, scrolled to #booking and tapped Tue 15 Dec once (adds booking_seen + date_picked,
  mobile direct "/" on 12-14). No time tapped, no typing.

- 2026-12-13 ~09:25–09:30 UTC: funnel health check on /priser. Added funnel_counts 12-13 booking_seen
  desktop direct /priser 1 (a direct POST) and mobile direct /priser 1 (Playwright scroll at 375 px), plus two
  analytics_sessions on /priser (built-in browser at 1024 px, Playwright 375 px). Tap/scroll only, no typing,
  no consent.

- 2026-12-08 ~11:15–11:45 CET: live checks of "/" and /stralkastarpolering at 375 px (scroll only, no taps on
  forms, no typing, no consent). These added booking_seen for "/" and /ppf (mobile, direct) and one sticky_book_clicked on /ppf on 12-08
  (one tap on the pill to test it; no form typing).

- 2026-12-08: none on the live site (verification ran on a local build).

- 2026-12-07 ~22:30–22:45 CET: 3 mobile-emulated sessions on `/` (one with `?v=0be03b8`), tap-only, no typing.

## funnel_counts 12-08..12-11 (4 days)

booking_seen 19 (ads 5, organic 7, direct 7), date_picked 3, time_picked 2, details_started 2, submit_clicked 2
(both desktop "direct": 12-08 /, and 12-11 = the ChatGPT booking, mislabelled before de728a1),
sticky_book_clicked 2 (1 real, ads mobile 12-09), chat_opened 2, phone_clicked 1 (ads mobile 12-10).

## Bookings (real, not cancelled)
- 11-23 organic "/" 899; 12-02 organic "/" 899; 12-06 organic "/" 2599 (polering+PPF); 12-07 direct "/" 899.
  Ads 12-04..12-11: 434.70 kr, 33 clicks, 0 bookings (account closed by the owner 12-11).
- 12-11 ChatGPT → /stralkastarpolering-vallentuna 899 was **cancelled** on the job day (12-12 09:35, no reason
  given). Only cancellation of 17 web bookings in 120 days, so not a pattern. ChatGPT: 13 sessions / 10 visitors
  in 30 d, 0 kept bookings.
- None since. Last 7 d (owner IP and bots out): 115 sessions (prev 7 d: 101); organic mobile 25 / 18 visitors
  (prev 27 / 20).

## funnel_counts 12-11..12-13
- 12-11: booking_seen 3, date/time/details/submit 1 each (desktop direct "/"). 12-12: none (9 real sessions,
  none reached a booking form). Endpoint and client checked on 12-13 (rows land; see audit visits), so zero
  means no one got there, not broken tracking.

## funnel_counts 12-12..12-14 (morning)
- 12-12: none. 12-13 real: organic mobile booking_seen 2, date_picked 1, details_started 1, no time_picked,
  no submit (one 12-min /stralkastarpolering-sodertalje visit, consent given; tapped the left time column
  then focused a field, typed nothing). The desktop/mobile direct /priser rows on 12-13 were the loop's.

## Sessions (bots + owner IP out), last 7 d to 12-14 10:20 vs 7 d before
- All 101 vs 103. Organic mobile 19 (15 visitors) vs 28 (18); organic desktop 10 vs 15; direct desktop 30 vs
  29; direct mobile 16 vs 15; Ads tail 24 vs 14 (stops now); AI 0 tagged this week.
- Bookings: none kept since 12-07 (12-11 ChatGPT one cancelled). Dec kept: 4 397 kr (3 jobs).

## Booking rules seen live (2026-12-14, /api/bookings)
- weekdays [Mon–Fri, Sun] (Saturday off), Mon–Fri 16–21 (last start 20:00), Sun 08–20, horizon 90 d,
  max 2 bookings weekdays / 4 weekend. 12-24, 12-25, 12-31 are bookable. Re-read each run and compare with
  the hours copy (site, schema, llms.txt) until ROADMAP 29 makes them one source.

## Decisions

- 2026-12-15 run 8: ROADMAP 32 shipped now (not judged against afb2fb1's metric: it fires only after the
  details step, so time_picked ÷ date_picked stays clean). Sticky bar first read (due 12-15): kept. 1 real
  tap in 7 days, and the 0 bookings after vs 3 in the 14 d before follow the traffic drop (Ads off,
  December), not the bar. Re-read 12-29 with 3 weeks of rows. ROADMAP 17: another session (bb3b7ff, 12-14)
  aimed /stralkastarpolering at "polera strålkastare" and took "Stockholm" out of its title, so the hub owns
  the term. Judge on 2027-01-11 (28 d after that change), not 01-06.

- 2026-12-14 run 7: the site's hours copy follows the admin rules (Saturday off), not the other way round:
  opening Saturday is Teo's call, and promising a day the calendar won't take is misleading. The 20:00
  weekday slot is shown because the server already offers it. ROADMAP 32 waits one run so today's picker
  change is read alone.

- 2026-12-13 run 6: Christmas wording on /presentkort runs 1–24 Dec every year via a date switch (no follow-up
  needed). Ads steps retired until the owner reopens Ads. ChatGPT no longer called the best channel.

- 2026-12-11 run 5: the owner paused the Search campaign himself (12-11 09:04, mobile app). The loop does not
  re-enable it; restarting is his call. No Ads changes this run.

- 2026-12-09 run 4: Ads budget stays 60 kr/day although 12-08 spent 119.79 kr. That is Google's up-to-2× daily
  over-delivery, evened out over the month (launch to date 59 kr per calendar day, ≈ 74 kr on the 4 days ads served). Lowering to 30 kr would make 60 kr
  a hard daily ceiling but halve the clicks; flagged to the owner, who can ask for it in chat.
- 2026-12-09 run 4: Ads negatives cream / kräm / slipning added; "göra rent" added and removed the same run
  (cleaning searches stay, like putsa/fixa, until data shows they don't book).

- 2026-12-08 run 3: removed the struck-through "before" prices (1499/2499/3499) everywhere, the hero sticker now
  says "Fast pris". Reason: 899/1899/2599 kr has been the only price since September, so the strike-through
  breaks prisinformationslagen 7 a § and the Floor. Watch "/" and /priser conversion; an honest anchor
  (new headlights cost 5 000–20 000 kr each) replaces it in the picker.
- 2026-12-08 run 3: hero eyebrow "Begränsat antal platser denna vecka" replaced with "Vi kommer till dig i hela
  Stockholms län": 1.1 bookings/week (90 d) against ~44 open slots/week, so the scarcity was not true (ROADMAP 11).
- 2026-12-08 run 3: "899 kr has always been the price" is backed by bookings: 799 kr until 2026-09-02, 899 kr on all
  15 polering bookings since 09-04; 1 499 kr was never charged.

- 2026-12-08 run 2: built the funnel counters (ROADMAP 1 + 7) and left the picker redesign until the counts
  exist. The migration can't be applied by the loop (project "rest" is outside the Supabase MCP), so the owner runs
  it. No Ads change: one partial evening of data after the payment pause.

- 2026-12-07 run 1 stopped after one slice (≈ 1 h, not the 6 h budget): it started at 22:25, 25 min after the
  Ads review, and the next item (cookieless funnel counters) needs a production migration, a new public endpoint
  and a privacy-text check, which the 10:07 run will do with a full budget.

- 2026-12-07: first lever = mobile picker assist (cheap, safe, no copy or price change). Bigger picker redesign waits
  until the funnel is measurable (ROADMAP 1).

## Waiting on data

- First-screen strip (b5283f2, live 2026-12-16 ~10:25 CET) on /priser, /ppf, /polering-ppf,
  /stralkastarrenovering, /gula-stralkastare, /byta-stralkastare-pris: booking_seen ÷ sessions landing
  on those pages and their bookings, 12-16..2027-01-13 vs the 28 d before. Read first on 12-30.

- Picker run 8 (150d05e only open hours, 59debe1 grid above the banner, 80bdc67 callback line, all live
  12-15 ~10:30 CET): mobile time_picked ÷ date_picked (0 of 2 real since 12-08; the loop's 4 date picks on
  12-15 /priser mobile direct are not real) and callback_sent on booking pages. Read once ≥ 10 real
  mobile date picks; mention the count every run.

- Hours + 20:00 slot (afb2fb1, live 12-14 ~10:45 CET; 20:00 seen in the live grid for Tue 15 Dec): weekday
  20:00 bookings and mobile time_picked ÷ date_picked; first read 12-28. ROADMAP 30 builds if that ratio
  stays < 60 % over ≥ 10 date picks.
- Location fact box (f3a074b): sessions landing on location pages → bookings, 12-14..2027-01-11 vs the 28 d
  before (the box's button counts on "/").
- Admin step card (89365d6): no metric; check next run that it renders (owner sees it).

- Sticky mobile bar (1e64a0d, live 2026-12-08 ~11:10): compare mobile booking_seen, date_picked and bookings
  for the 14 days after with the 14 days before (bookings) / with sticky_book_clicked share. First read 12-15.
- funnel_counts: collecting since 12-08 (10 rows on 12-09 morning, see above). Breadcrumb anchor (b75198b):
  judge GSC "strålkastarpolering" on "/" (6.7) in the 28 d to 2027-01-06.

- Funnel counters (b53cf01): migration applied 2026-12-08 (0 rows at apply time). Check next run: `select step, device, channel, sum(n) from funnel_counts group by 1,2,3`.
- /presentkort and home Christmas copy: first run after 12-25 checks it is gone (title back to "Presentkort på
  strålkastarpolering i Stockholm", no strip on "/"). Read giftcard_requested 12-13..12-24.
- (Closed 12-13: Ads max-CPC and Ads conversion items; the account was closed 12-11.)

- Mobile picker assist (0be03b8): judge when ≥ 60 mobile sessions reach the booking zone after deploy (≈ 10 weeks
  now that scroll data is consent-gated), or sooner once ROADMAP 1 counts the steps without consent.
