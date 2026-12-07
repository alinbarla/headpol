# Sales loop: roadmap

Ranked by expected sales impact ÷ effort. Each item: source, hypothesis, metric. Status: open / shipped / dropped
(reason) / waiting (number + threshold). The loop owns this file.

## Open

1. **Cookieless booking-funnel counters.** Source: run 1 (2026-12-07) found that custom dataLayer events
   (`ppf_add_on`, `booking_date_selected`, gift-card events) never reach GA4 (GA4 28 d shows only automatic events,
   `form_start` 1, `purchase` 1), and since 2026-12-07 the heatmap/input data needs Analys consent. So the picker
   steps cannot be measured at all. Hypothesis: aggregate counters per day × page × device × step (booking section
   seen, date picked, time picked, details started, submitted), no IDs, no cookies, stored server-side like the
   cookieless visit counts, let every later change be judged. Metric: makes the funnel measurable; ship before any
   bigger picker redesign. Check the consent banner text covers it (aggregate, no personal data).
2. **GTM "All anal" event (78 in 28 d) and dataLayer → GA4 forwarding.** Source: GA4 eventName report, run 1.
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

## Shipped

- 2026-12-07 · Mobile picker assist: after a date tap the time grid scrolls into view; after a time tap the details
  panel scrolls into view (only when off-screen, reduced-motion aware, never focuses inputs). Waiting on data:
  judge when ≥ 60 mobile sessions reach the booking zone after the deploy (≈ 10 weeks now that scroll depth is consent-gated), metric =
  mobile sessions that type a name ÷ mobile sessions reaching the booking zone (baseline ≈ 8 / 50, 60 d vs 30 d
  windows, consent-gated so read it as a trend only).
