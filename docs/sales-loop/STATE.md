# Sales loop: state

- Runs so far: 3.
- Last run: 2026-12-08 10:07 scheduled run (run 3).
- Discovery angles used: run 1 = own funnel on mobile at 375 px + measurement audit (DB fields, GA4 events).
  Run 2 = measurement (funnel counters) + Search Console page/query check.
  Run 3 = mobile navigation (no book button after the hero) + copy/offer and legal pass on prices
  (/stralkastarpolering ad landing page, picker, hero sticker).
  Next angles, in order: competitors' booking flows (ROADMAP 13), chat/Lumi quality (read recent chats,
  aggregates), /priser copy, partnerships (besiktning, garages).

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

- 2026-12-08 ~11:15–11:45 CET: live checks of "/" and /stralkastarpolering at 375 px (scroll only, no taps on
  forms, no typing, no consent). These added booking_seen for "/" and /ppf (mobile, direct) and one sticky_book_clicked on /ppf on 12-08
  (one tap on the pill to test it; no form typing).

- 2026-12-08: none on the live site (verification ran on a local build).

- 2026-12-07 ~22:30–22:45 CET: 3 mobile-emulated sessions on `/` (one with `?v=0be03b8`), tap-only, no typing.

## Decisions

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

- Sticky mobile bar (1e64a0d, live 2026-12-08 ~11:10): compare mobile booking_seen, date_picked and bookings
  for the 14 days after with the 14 days before (bookings) / with sticky_book_clicked share. First read 12-15.
- funnel_counts: 0 rows at 11:00 on 12-08 (quiet morning, endpoints verified). Read again next run.

- Funnel counters (b53cf01): migration applied 2026-12-08 (0 rows at apply time). Check next run: `select step, device, channel, sum(n) from funnel_counts group by 1,2,3`.
- Ads max-CPC ceiling: decide after 3 full days since the 12-07 restart (12-08..12-10).

- Mobile picker assist (0be03b8): judge when ≥ 60 mobile sessions reach the booking zone after deploy (≈ 10 weeks
  now that scroll data is consent-gated), or sooner once ROADMAP 1 counts the steps without consent.
- Ads: 0 conversions since launch 12-04 (176 kr spent); bidding is the loop's call (no plan limits since 2026-12-08).
