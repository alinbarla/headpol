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
  "All anal" event ×78). Don't plan measurement around `track()` until GTM forwards them.
- On the live site, `scrollIntoView` from a script did not move the page as expected (rects stayed ~10 000 px), so
  measure picker layout from relative positions: time grid starts ~150 px below the tapped day row, details ~540 px
  below. Better: test scroll behaviour on a local build.
- Never type into the live booking form during audits: it creates a `dropped_visitors` lead.
