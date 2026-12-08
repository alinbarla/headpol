# Sales loop: roadmap

Ranked by expected sales impact ÷ effort. Each item: source, hypothesis, metric. Status: open / shipped / dropped
(reason) / waiting (number + threshold). The loop owns this file.

## Open

1. **Cookieless booking-funnel counters: shipped and migrated 2026-12-08; collecting.** Steps
   counted per day × page × device × channel: booking_seen, date_picked, time_picked, details_started,
   submit_clicked, phone_clicked (table `funnel_counts`, endpoint `/api/analytics/funnel`). Nothing is stored until
   the owner runs `supabase/migrations/202612090001_funnel_counts.sql` in the SQL Editor (the loop can't reach the
   "rest" project). Next run: `select step, device, channel, sum(n) from funnel_counts group by 1,2,3`; once
   rows appear, this becomes the yardstick for items 3 and 6.
2. **DONE 2026-12-08 (5d7f582).** "All anal" came from GTM-5R4PWQ2N and stopped on 2026-11-20 when the
   container started to 404 (GA4: last hit 11-20, 254 since 10-09, none after). Site events now go to GA4
   directly via `trackSiteEvent` (lib/analytics/siteEvent.ts: gtag event, send_to G-5FC03QW2M4). No GTM needed.
   Old text: **GTM "All anal" event (78 in 28 d) and dataLayer → GA4 forwarding.** Source: GA4 eventName report, run 1.
   Hypothesis: a misnamed GTM tag sends a junk event and no tag forwards our custom events, so GA4/Ads can't see
   micro-conversions. Needs the GTM container (UI only; check whether the API tools reach it, else "Only the owner").
   Metric: GA4 shows booking_date_selected / booking_time_selected / ppf_add_on.
3. **Mobile: booking form is 9.3k px down a 16.3k px home page.** Source: 375 px audit run 1; 50 of 130 mobile "/"
   sessions (30 d) scroll ≥55 %, but only 8 mobile sessions in 60 d typed a name (and 4 of those 8 booked).
   Hypothesis: a compact "Välj tid" step higher up (or a sticky bottom "Boka – 899 kr" bar that jumps to #booking)
   gets more people into the picker. Metric: booked / mobile "/" sessions (baseline 30 d: 3 organic-mobile bookings
   of 157 sessions, 1.9 %). Check existing sticky CTA first (there is a "Boka" in the header).
4. **Win-back / maintenance email for past customers** (only where the law allows: existing customers, similar
   service, clear opt-out). Source: polished headlights yellow again after 1–2 years. Hypothesis: repeat jobs and
   PPF upsell. Metric: repeat bookings. Effort medium; customer base is ~15 jobs, so value is small until it grows.
5. **Desktop direct traffic is mostly internal.** Source: 105 desktop direct sessions in 30 d, 0 bookings. Hypothesis:
   owner/team visits inflate the baseline; flag known internal visitors (admin cookie → `is_internal`) so
   conversion rates are true. Metric: honest denominator.

6. **Admin "Bokningssteg" card.** Source: run 2. Hypothesis: Teo (and the loop) sees where visitors stop (seen →
   date → time → details → submit, by device/channel, 7 and 30 d) on the admin home, so fixes target the real
   leak. Metric: decisions backed by the counts. Build after item 1's table has a few days of rows.
7. **Count the other ways to buy.** Source: run 2 (only the picker and phone links are counted). Hypothesis: chat
   opened, callback sent, gift card requested and business quote sent are real sales paths; counting them per
   page/channel shows which pages sell. Metric: complete path counts. Small: add steps + calls in the 4 forms.
8. **Home page ranking for "strålkastarpolering".** Source: Search Console 28 d to 12-07: the head term has 219
   impressions at position 7.4 (CTR 1.8 %), the home page 1 049 impressions at 6.1 (CTR 2.9 %); the title is
   already on target, so it's a ranking problem. Hypothesis: stronger internal links with that anchor from the
   cluster pages and a short "Vad är strålkastarpolering?" block on "/" lift it into the top 3. Metric: GSC
   position and clicks for the query (use `seo-pro`).
9. **Ads: more clicks per 60 kr.** Source: Ads 12-05 (full day) 7 clicks at 11.5 kr vs 12-07 evening 3 at 19 kr
   under a 20 kr max-CPC ceiling. Hypothesis: a lower ceiling (≈ 12–14 kr) buys more ad visits a day while there
   are no conversions to bid on. Decide in the Ads review once there are 3 full days after the 12-07 restart.
   Metric: ad sessions/day and paid bookings.

## Shipped

- 2026-12-07 · Mobile picker assist: after a date tap the time grid scrolls into view; after a time tap the details
  panel scrolls into view (only when off-screen, reduced-motion aware, never focuses inputs). Waiting on data:
  judge when ≥ 60 mobile sessions reach the booking zone after the deploy (≈ 10 weeks now that scroll depth is consent-gated), metric =
  mobile sessions that type a name ÷ mobile sessions reaching the booking zone (baseline ≈ 8 / 50, 60 d vs 30 d
  windows, consent-gated so read it as a trend only).
