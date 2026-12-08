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
