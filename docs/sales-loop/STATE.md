# Sales loop: state

- Runs so far: 2.
- Last run: 2026-12-08 morning (run 2).
- Discovery angles used: run 1 = own funnel on mobile at 375 px + measurement audit (DB fields, GA4 events).
  Run 2 = measurement (funnel counters) + Search Console page/query check.
  Next angles, in order: competitors' booking flows (Swedish headlight / mobile car-care), copy and offer on
  /priser and /stralkastarpolering (ad landing page), chat/Lumi quality, partnerships (besiktning, garages).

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

- 2026-12-08: none on the live site (verification ran on a local build).

- 2026-12-07 ~22:30–22:45 CET: 3 mobile-emulated sessions on `/` (one with `?v=0be03b8`), tap-only, no typing.

## Decisions

- 2026-12-08 run 2: built the funnel counters (ROADMAP 1 + 7) and left the picker redesign until the counts
  exist. The migration can't be applied by the loop (project "rest" is outside the Supabase MCP), so the owner runs
  it. No Ads change: one partial evening of data after the payment pause.

- 2026-12-07 run 1 stopped after one slice (≈ 1 h, not the 6 h budget): it started at 22:25, 25 min after the
  Ads review, and the next item (cookieless funnel counters) needs a production migration, a new public endpoint
  and a privacy-text check, which the 10:07 run will do with a full budget.

- 2026-12-07: first lever = mobile picker assist (cheap, safe, no copy or price change). Bigger picker redesign waits
  until the funnel is measurable (ROADMAP 1).

## Waiting on data

- Funnel counters (b53cf01): waiting on the owner to run `supabase/migrations/202612090001_funnel_counts.sql`.
  Check next run: `select step, device, channel, sum(n) from funnel_counts group by 1,2,3`.
- Ads max-CPC ceiling: decide after 3 full days since the 12-07 restart (12-08..12-10).

- Mobile picker assist (0be03b8): judge when ≥ 60 mobile sessions reach the booking zone after deploy (≈ 10 weeks
  now that scroll data is consent-gated), or sooner once ROADMAP 1 counts the steps without consent.
- Ads: 0 conversions since launch 12-04 (176 kr spent); bidding is the loop's call (no plan limits since 2026-12-08).
