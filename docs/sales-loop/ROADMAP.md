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
3. **Slice 1 SHIPPED 2026-12-08 (1e64a0d): sticky mobile "Boka tid · 899 kr" + call bar** after 480 px, hidden
   while #booking or the footer is on screen; on /ppf and /polering-ppf it opens the form on that service. Counted
   as `sticky_book_clicked` (funnel_counts). The header's "Boka" was only inside the closed "Meny" on phones.
   Next slice (only if sticky clicks are high but date_picked stays low): a compact "Välj tid" step higher up.
   Judge on: sticky_book_clicked vs booking_seen and date_picked per mobile page, and mobile bookings.
   Original item: **Mobile: booking form is 9.3k px down a 16.3k px home page.** Source: 375 px audit run 1; 50 of 130 mobile "/"
   sessions (30 d) scroll ≥55 %, but only 8 mobile sessions in 60 d typed a name (and 4 of those 8 booked).
   Hypothesis: a compact "Välj tid" step higher up (or a sticky bottom "Boka – 899 kr" bar that jumps to #booking)
   gets more people into the picker. Metric: booked / mobile "/" sessions (baseline 30 d: 3 organic-mobile bookings
   of 157 sessions, 1.9 %). Check existing sticky CTA first (there is a "Boka" in the header).
4. **Win-back / maintenance email for past customers** (only where the law allows: existing customers, similar
   service, clear opt-out). Source: polished headlights yellow again after 1–2 years. Hypothesis: repeat jobs and
   PPF upsell. Metric: repeat bookings. Effort medium; customer base is ~15 jobs, so value is small until it grows.
5. **Run 3 finding:** the owner's IP (EXCLUDED_VIEWER_IPS) is 23 of 157 organic-mobile sessions (30 d) but only 1 of
   105 desktop-direct, so desktop direct is NOT the owner at home; likely dev/automation sessions (Claude browsers,
   Vercel checks) from other IPs. Query rule added to INSTRUCTIONS (exclude EXCLUDED_VIEWER_IPS). Corrected organic
   mobile: 134 sessions, 3 bookings (2.2 %). Still open: tag automation visits (e.g. a `?_v=` / headless UA flag) —
   waiting until funnel_counts gives a cleaner yardstick (2 weeks of rows, read 12-22).
   Original: **Desktop direct traffic is mostly internal.** Source: 105 desktop direct sessions in 30 d, 0 bookings. Hypothesis:
   owner/team visits inflate the baseline; flag known internal visitors (admin cookie → `is_internal`) so
   conversion rates are true. Metric: honest denominator.

6. **SHIPPED 2026-12-14 (run 7): admin home "Booking steps" card** (7/30 d, step × device, rate vs the step
    before, plus phone/chat/callback/gift-card/quote/sticky rows; follows the page's 7/30 switch). Next slice
    only if Teo uses it: a per-page split. Old: **Admin "Bokningssteg" card.** Source: run 2. Hypothesis: Teo (and the loop) sees where visitors stop (seen →
   date → time → details → submit, by device/channel, 7 and 30 d) on the admin home, so fixes target the real
   leak. Metric: decisions backed by the counts. Build after item 1's table has a few days of rows.
7. **DONE (found in run 4): already shipped in b53cf01.** chat_opened, chat_message_sent, callback_sent,
   giftcard_requested and quote_sent are counted in ChatWidget, CallbackForm, GiftCardRequestForm and
   BusinessQuoteForm. Old text: **Count the other ways to buy.** Source: run 2 (only the picker and phone links are counted). Hypothesis: chat
   opened, callback sent, gift card requested and business quote sent are real sales paths; counting them per
   page/channel shows which pages sell. Metric: complete path counts. Small: add steps + calls in the 4 forms.
8. **Slice 1 SHIPPED 2026-12-09 (b75198b): the breadcrumb home link on every cluster page and /foretag reads
   "Strålkastarpolering" (was "Start"), matching the JSON-LD BreadcrumbList name.** Split by page (28 d to 12-08):
   "/" owns the head term (187 impressions at 6.7, CTR 1.6 %), /stralkastarpolering has 12 at ~20, so no
   cannibalisation; /sv/* URLs 308 to the unprefixed ones. "/" already has a "Vad är strålkastarpolering?" FAQ.
   Judge: GSC position for "strålkastarpolering" on "/" over the 28 d to 2027-01-06 (baseline 6.7).
   Older: **Waiting (next run, with `seo-pro`):** first split the query by page in Search Console (both "/" and
   /stralkastarpolering may compete for the head term). Run 3 spent its time on the legal and mobile fixes.
   Original: **Home page ranking for "strålkastarpolering".** Source: Search Console 28 d to 12-07: the head term has 219
   impressions at position 7.4 (CTR 1.8 %), the home page 1 049 impressions at 6.1 (CTR 2.9 %); the title is
   already on target, so it's a ranking problem. Hypothesis: stronger internal links with that anchor from the
   cluster pages and a short "Vad är strålkastarpolering?" block on "/" lift it into the top 3. Metric: GSC
   position and clicks for the query (use `seo-pro`).
9. **DROPPED 2026-12-13: Ads account closed by the owner (12-11).** Old: **ON HOLD 2026-12-11: the owner paused the Search campaign (09:04, mobile app).** Full days 12-09/12-10 ran at
   12.3–12.9 kr CPC, so a ceiling cut would change little. Revisit only if the owner restarts the ads.
   **Ads: more clicks per 60 kr.** Source: Ads 12-05 (full day) 7 clicks at 11.5 kr vs 12-07 evening 3 at 19 kr
   under a 20 kr max-CPC ceiling. Hypothesis: a lower ceiling (≈ 12–14 kr) buys more ad visits a day while there
   are no conversions to bid on. Decide in the Ads review once there are 3 full days after the 12-07 restart.
   Metric: ad sessions/day and paid bookings.

10. **Slice 2 DROPPED 2026-12-13 (no Ads account).** Slice 1 SHIPPED 2026-12-08 (cd32b88): the sticky bar sends `sticky_book_click` to GA4. Next was: mark the
    useful GA4 events (date picked, callback, chat) as Ads secondary conversions once they show in GA4 (from 12-09).
    Original: **Send the sales-path counts to GA4 too.** Source: run 3 (the other session's `trackSiteEvent`, 5d7f582).
    Hypothesis: `sticky_book_clicked` and the other funnel steps as GA4 events (and later as Ads secondary
    conversions) let Smart Bidding learn from more than ~1 booking a week. Metric: GA4 shows the events; Ads gets a
    micro-conversion signal. Small: call `trackSiteEvent` next to `countFunnelStep` in MobileBookBar.
11. **DECIDED + SHIPPED 2026-12-08:** replaced with "Vi kommer till dig i hela Stockholms län". Data: 1 booking this
    week and 1.1/week over 90 d against ~44 open hourly slots a week, so "limited spots this week" was not true in
    practice (Floor: no fake scarcity). The owner can put it back in chat.
    Original: **Hero eyebrow "Begränsat antal platser denna vecka" is a standing scarcity claim.** Source: run 3 legal pass.
    It is the owner's flyer copy (2026-08-20) and shown every day. Hypothesis: a true line (e.g. the next free day
    from the real calendar, or "Vi kommer till dig i hela Stockholm") keeps the urgency honest. Owner decision
    asked in the run 3 report; change only after the owner answers (the free-times strip was his "no", so a
    next-free-day line needs his OK too).
12. **Slice 1 SHIPPED 2026-12-08 (de1ceb5): picker line "Fast pris per par, moms ingår. Jämför: en ny
    strålkastare kostar ofta 5 000–20 000 kr styck."** Next slice: the same comparison beside the price on "/" and
    /priser if the funnel shows booking_seen → date_picked lower than before the strike-through went.
    Original: **Honest price anchor instead of the removed "ord." prices.** Source: run 3. Hypothesis: the strike-through was
    doing anchoring work; a true comparison ("Nya strålkastare: ofta 5 000–20 000 kr styck. Polering: 899 kr/par")
    next to the price on "/", /priser and the picker restores it legally. Metric: booking conversion on those pages
    (funnel booking_seen → submit_clicked).
13. **DONE run 4 (light):** a web search for mobile headlight polishing in Stockholm with price + booking found
    no visible competitor offer: results are DIY kits (Biltema, Meguiars ~362 kr), directories (Reco.se, Eniro)
    and a Norwegian ad at 1 000 kr. The organic competition is DIY content, not firms (→ 16, 18). A deeper look at
    the booking flows of Reco-listed Stockholm bilvård firms is still open.
    Old: **Next run (first discovery angle):** run 3's discovery went to the legal pass and the mobile navigation.
    **Competitor booking flows.** Source: STATE rotation. Look at 3–5 Swedish
    headlight / mobile car-care firms' mobile booking (steps, price display, trust, deposit), list what they do
    better. Metric: new buildable items.

14. **SHIPPED 2026-12-08: picker defaults to the page's service on /ppf and /polering-ppf.** Found while testing the
    sticky bar: a visitor on /ppf (an ad sitelink and price-asset URL) saw "Polering 899 kr" preselected in the form.
    Metric: PPF / package bookings from those pages (funnel submit_clicked per page).
15. **Cookie banner covers the sticky bar on the first visit.** Source: run 3 review. The consent banner (z-50,
    bottom) sits over the bar (z-40) until the visitor chooses; that is right for consent. Watch: if
    sticky_book_clicked stays near 0 on first-visit-heavy ad pages while booking_seen is fine, test placing the bar
    above the banner. Metric: sticky_book_clicked on ad pages.

16. **Reco.se company profile (owner action).** Source: run 4 competitor search: Reco is the review/quote
    directory that shows for Stockholm car care (42 reviewed bilvårdare in Stockholm), and one visitor request goes
    to several firms. Hypothesis: a free profile brings quote requests and a trusted review page (reviews collected
    by Reco only; no review-request emails from us, per the Floor). Needs an account → "Only the owner can do".
    Metric: referral sessions from reco.se, quote requests.
17. **Run 8 note:** another session decided this on 12-14 (bb3b7ff): /stralkastarpolering now targets
    "polera strålkastare" (title, H1, intro, no "Stockholm"), the price and home cards and the phone menu link
    to it with that anchor. The loop keeps that choice. **Judge on 2027-01-11** (28 d after): hub position for
    "polera strålkastare" (19.8 overall, 28 d to 12-14) and whether "/" keeps "strålkastarpolering" (6.6).
    **Run 6 note:** with Ads closed, the hub /stralkastarpolering no longer needs ad message match, so either
    page may take the term on 2027-01-06. **WAITING until 2027-01-06** (the 28 d after this run's breadcrumb and kit-guide changes). Then rerun
    `gsc_search_analytics` query × page for "polera strålkastare": if the hub is still past position 20 while "/"
    is near 12, point the guides' "Polera strålkastare" anchors at "/" (or the reverse if the hub has caught up).
    **"polera strålkastare" is split between two pages.** Source: GSC 28 d to 12-08: 177 impressions at 19.2
    overall; "/" 73 at 11.9, /stralkastarpolering 99 at 24.8 (both titles say "polera strålkastare"; every guide
    links to the hub with the anchor "Polera strålkastare"). "polering av strålkastare" 57 at 32.8 (hub 46 at
    34.8), "polering strålkastare" 51 at 14. Hypothesis: one clear target wins page 1. Next run with `seo-pro`:
    strengthen the hub (also the ad page, so keep message match) or point the guides' anchor at "/". Don't touch
    the "/" title/H1 (it carries every booking). Metric: position + clicks for the three queries.
18. **Slice 1 SHIPPED 2026-12-09 (c4a234c).** Query × page showed the DIY searches land on the hub
    /stralkastarpolering (Jula 48 at 10.4, Mekonomen 23 at 8.8, Autosol 16 + 7 at ~12; 0 clicks), not the kit
    guide (only "strålkastarrenovering kit" at 27). The hub already links to the guide from its DIY section. The
    guide's title is now "Polera strålkastare med kit från Jula, Biltema, Mekonomen?", its description adds
    Mekonomen and Autosol, and it has a new Autosol FAQ. Judge on 2027-01-06: impressions/clicks of
    /polera-stralkastare-kit for these queries (now ~0).
    **DIY-product searches land near page 1.** Source: GSC 28 d: "polera strålkastare jula" 48 at 10.4,
    "…mekonomen" 26 at 8.1, "…autosol" 17 + 7 at ~11, "polera lyktglas" 23 at 19.7. Hypothesis: the
    /polera-stralkastare-kit guide (honest kit vs. professional: when a kit is enough) ranks for these and turns
    DIY-ers whose kit fails into bookings. Check which page ranks for each first. Metric: GSC clicks to the guide
    and its booking_seen in funnel_counts.

19. **SHIPPED 2026-12-11 (de728a1 + migration 202612110001 applied): funnel channel `ai_assistant`.** Source: run 5:
    the 12-11 booking came from ChatGPT (`utm_source=chatgpt.com`, /stralkastarpolering-vallentuna), but its funnel
    steps were counted as "direct" (ChatGPT strips the referrer). ChatGPT: 13 sessions / 10 visitors since 11-18,
    1 booking (≈ 8 % of sessions vs ≈ 2 % organic mobile). Metric: ai_assistant booking_seen → submit per page.
    **Update run 6:** that booking was cancelled on the job day, so ChatGPT is 13 sessions / 0 kept bookings.
    Still worth tracking (assistants send buyers with intent), but not "the best channel".
20. **SHIPPED 2026-12-11 (abc937c): IndexNow key + `node scripts/indexnow.mjs`.** ChatGPT search and Copilot answer
    from Bing's index. All 54 sitemap URLs submitted (202). Run it after any content change (pass paths to submit
    only those). Owner: add the site in Bing Webmaster Tools (import from Search Console) to see Bing's numbers.
    Metric: ai_assistant sessions/week (baseline ≈ 3/week since 11-18), Bing referral sessions.
21. **CLOSED 2026-12-14 (8c5607e):** Smedby (Väsby) and Viby (Sollentuna) confirmed; the "avfart
    Tumba/Hågelby" exit and Aspnäs in Järfälla found no source, so reworded ("via E4/E20 … mot Tumba") or
    removed. **SHIPPED 2026-12-13 (71868cd): ~125 names checked, 9 fixed.** Still unconfirmed (likely right, no source
    found yet): "Avfart Tumba/Hågelby" off E4/E20 (locations.ts ~401, 455; localities.ts ~618), Smedby (Upplands
    Väsby), Viby (Sollentuna), Aspnäs (Järfälla). Next run: confirm on Lantmäteriet/Trafikverket or reword.
    Original: **Fact-check every location page (open).** Source: run 5: the Vallentuna description named "Oroust" (Orust is an
    island in Bohuslän), on the very page ChatGPT sent a customer to. Hypothesis: invented place names hurt trust
    and AI citations. Check every `lib/content/locations.ts` area/street name against a map source (Lantmäteriet /
    Wikipedia); fix or remove anything not verifiable. Metric: zero unverifiable names; ai_assistant sessions.
22. **DECIDED 2026-12-13: stays manual.** A deploy hook would need a Vercel env/secret change (owner only); the
    loop pings changed paths after each content push (`MSYS_NO_PATHCONV=1`, see INSTRUCTIONS). Old:
    **IndexNow on deploy (open, small).** Source: run 5. Hypothesis: pinging changed URLs automatically (e.g. a
    post-deploy step or the loop running the script after content commits) keeps Bing/ChatGPT fresh. Metric: Bing
    crawl dates once the owner adds Bing Webmaster Tools.
23. **Slice 1 SHIPPED 2026-12-14 (f3a074b): every location page (42) shows a fact box under the lead** (899
    kr/par fast pris, vi kommer till din adress, 45–60 min, du betalar efter jobbet, 12 månaders garanti) with
    Boka tid + Ring buttons; before, price and a book button sat below the before/after slider. "/", /priser
    and /stralkastarpolering already had price + CTA on the first screen (hub has an offer strip). Judge:
    the box's "Boka tid" goes to /#booking, so its steps count on "/", not on the location page. Judge on
    bookings and analytics_sessions whose landing_path is a location page (sessions → bookings, and
    location-landing visitors who reach "/" in the same visit), 12-14..2027-01-11 vs the 28 d before.
    Next slice if needed: count the box's button as its own funnel step (needs the migration's step list). Old: **Pages ChatGPT sends people to answer the basics on the first screen (open).** Source: run 5. ChatGPT sent visitors to
    /, /priser, /stralkastarpolering and the Järfälla, Täby, Vallentuna pages. Hypothesis: those pages answer the
    questions an assistant summarises (price, area, time on site, guarantee, payment after the job) in the first
    screen; check each at 375 px and add a short fact box where missing. Metric: ai_assistant booking_seen → submit.

24. **Slice 1 SHIPPED 2026-12-13: Christmas wording on /presentkort, 1–24 Dec only.** Source: run 6: 2 of 9
    real sessions on 12-12 landed on /presentkort from Google, 12 days before Christmas. Title "Julklapp:
    presentkort på strålkastarpolering i Stockholm", eyebrow "Julklapp till någon med bil", one true line (the
    card is mailed as a PDF once paid, so it can be printed); no delivery-time promise. Turns itself off after
    24 Dec (ISR, hourly). Breadcrumb "Start" → brand like the other pages. Metric: giftcard_requested in
    funnel_counts and /presentkort sessions 12-13..12-24 (baseline: 2 sessions on 12-12, 0 requests counted
    since 12-08). Next slice (only if requests come): a small "Julklapp? Presentkort" link on "/" in December.
    Re-use the same switch next year (and maybe Mother's/Father's Day).
25. **Guide snippets with impressions and no clicks.** Source: GSC 28 d to 12-12. Slice 1 SHIPPED 2026-12-13:
    /gula-stralkastare (122 impressions at 7.5, 0 clicks; visible query "gula framlyktor" 12 at 7) title and
    description now say "framlyktor". Next: /byta-stralkastare-pris (238 at 5.2, CTR 1.7 %) and
    /stralkastare-besiktning (200 at 7.1, CTR 2 %): check their live SERP snippet first (most queries are
    anonymised). Judge each on 2027-01-10 (28 d after): clicks and CTR per page.
26. **Organic is the only paid-traffic replacement now (Ads closed 12-11).** Source: run 6. Ads brought 16
    mobile sessions in the last 7 d (the tail of the campaign); they stop now. Hypothesis: the local pack
    (Google Business Profile) and Bing/ChatGPT are the cheapest replacements. Owner actions: weekly GBP post with
    a before/after photo, add Bing Webmaster Tools (import from GSC). Loop actions: keep IndexNow after every
    content change; read GBP-sourced sessions (utm or referrer maps.google) if any. Metric: organic + AI
    sessions/week (last 7 d: organic 36, AI 2).
27. **WAITING on the owner** to name a partner (asked in the run 6 report); then the loop makes the A6 card +
    utm link the same run. **Besiktning partnership (open, needs owner for contact).** Source: /stralkastare-besiktning gets 200
    impressions in 28 d: people fail inspection on headlights. Hypothesis: a besiktning station or a garage
    near Teo hands out a card ("Underkänd på strålkastarna? Vi kommer till dig, 899 kr"). The loop can make a
    printable A6 card (PDF) with a page-specific `?utm_source=besiktning` link; the owner picks the partner.
    Metric: sessions with utm_source=besiktning and their bookings.

28. **SHIPPED 2026-12-14 (afb2fb1): hours follow the booking rules.** Source: run 7. The live rules (admin)
    have Saturday switched off (no Saturday booking ever) and weekdays to 21:00 (last start 20:00), but the
    site said "lör–sön 08–20, mån–fre 16–20" in the calendar note, FAQ, footer, two location texts, schema.org
    and llms.txt, and the picker grid (fixed 08–19) never showed the 20:00 weekday slot the server offers. Now:
    grid = 08–19 + the day's open times (lib/openingHours.ts, tested), the calendar note is built from the live
    rules (shown once they load), Lumi states only open days, static copy and schema say mån–fre 16–21, sön
    08–20. Metric: weekday 20:00 bookings (0 possible before), time_picked ÷ date_picked.
29. **One source for opening hours (open, medium).** Source: run 7 review. Schema.org (`OPENING_HOURS` in
    lib/seo.ts), the footer/FAQ copy and llms.txt are still hand-synced with the admin rules; if Teo re-ticks
    Saturday they drift again. Hypothesis: build them from `getBookingRules()` server-side (ISR) so a rule
    change updates the whole site. Metric: zero mismatches between the admin rules and the site's hours.
    Until then: every run compares `/api/bookings` rules with the copy (legal pass). **Waits (run 7):** the
    footer sits in every page's layout, so reading the rules there adds a database read to every ISR render;
    worth it only if the rules change again. Build it the first run the rules differ from the copy.
30. **SHIPPED 2026-12-15 (150d05e), early.** A run 8 tap at 375 px on /priser (Wed 16 Dec) showed the grid
    after the auto-scroll: "Välj tid" and six crossed-out hours 08–13, the open 16–20 below them and under the
    cookie banner. The day looked fully booked. Now the grid lists only the picked day's open hours (booked ones
    crossed out), and hours already past today are left out; 08–19 greyed out before a date is picked. Judge:
    mobile time_picked ÷ date_picked (0 of 2 real before) once ≥ 10 mobile date picks. Old text:
    **Picker: show the day's real hours first (open, test).** Source: run 7: a 12 min organic-mobile visit on
    /stralkastarpolering-sodertalje (12-13) picked a date, tapped in the left time column (crossed-out
    08–15 hours on a weekday), focused the details and left without a time. One visit is an anecdote.
    Hypothesis: on weekdays 8 of 13 buttons are crossed out; listing open hours first (or collapsing closed
    hours) gets more people from date to time. Judge first on funnel_counts: if time_picked ÷ date_picked
    stays < 60 % over ≥ 10 date picks, build it. Metric: time_picked ÷ date_picked (mobile).
31. **Holidays bookable (owner).** Source: run 7: /api/bookings offers 12-24, 12-25 and 12-31 16–21 like any
    weekday. If Teo isn't working then, a customer can book a slot nobody comes to. Owner closes those days in
    admin → Availability (or says he works). Metric: no holiday booking cancelled by us.
32. **SHIPPED 2026-12-15 (80bdc67).** 45 s after the first focus on a contact field, if the form is idle and
    name, email, phone and address are all still empty, a line under "Dina uppgifter" says "Hellre att vi
    ringer upp? Lämna bara ditt nummer, så bokar vi tiden ihop." next to the existing Ring mig upp button
    (GA4 event `callback_open_booking`; the sent form counts as `callback_sent` on that page). It hides as soon
    as anything is typed. Judge after ≥ 10 details_started: callback_sent on pages with details_started vs
    submit_clicked (should not drop). Old text: **Rescue the visitor who stops in the details step (open).** Source: run 7 (the Södertälje visit sat 9 min
    after focusing a field). Hypothesis: when a visitor has picked a date and focused the details for ≥ 60 s
    without typing, a quiet inline line "Hellre att vi ringer? Ring mig upp" (the existing callback form, no
    popup, no pressure) catches people who don't want to type their address. Metric: callback_sent from the
    booking section, submit_clicked unchanged. Needs no consent (no typing read).

33. **Read-only counts for chats, callbacks and gift cards (WAITING on the owner).** Source: run 8. The
    reporting role has never been able to read `chats`, `chat_messages`, `callback_requests` or `gift_cards`,
    so chat → booking, callback → booking and cards issued/redeemed (all named in Measure) were never measured,
    and the Supabase MCP lost project "rest" again. Migration `202612150001_readonly_sales_counts.sql` grants
    only non-personal columns (ids, times, status, page, role, kind, value), no text, names, phones, emails or
    codes. Owner runs it in the SQL Editor. Metric: the loop reports chat/callback/gift-card conversion.
34. **"polera strålkastare verkstad" lands on "/" with 0 clicks (open, watch).** Source: GSC 28 d to 12-14:
    32 impressions at 4.3 on "/", 0 clicks; /priser gets 8 at 2.1 with 1 click. People want a workshop; the
    home snippet sells the mobile service. Hypothesis: a short FAQ on /priser or the hub, "Behöver jag åka
    till en verkstad?" (no, we come to you, same result, 45–60 min), lets /priser take the query (its CTR is
    7.9 %). Don't touch the "/" title. Build when the query passes 60 impressions in 28 d. Metric: clicks.
35. **SHIPPED 2026-12-15 (59debe1).** After 150d05e the 5 open times landed at y 576–724 on a 740 px screen,
    all under the cookie banner (top 524), on every first visit. `revealNextStep` now treats any fixed bottom
    overlay marked `data-bottom-overlay` (the banner, ≥ 60 % of the width) as the screen's end; verified live
    at 375 px: times end at y 508, banner at 524. Same metric as 30. Old text:
    **Mobile never picks a time (watch, feeds 30).** Source: run 8: since 12-08 mobile went booking_seen 15 →
    date_picked 3 → time_picked 0 (desktop 1 → 1). With 1 loop pick in the 3, it's 0 of 2 real. If the next
    2 real mobile date picks also end without a time, build ROADMAP 30 without waiting for 10 picks, and
    first check the grid at 375 px for a tap-target or scroll problem (Playwright, date tap only).
36. **SHIPPED 2026-12-16 (b5283f2): first-screen offer strip on six search pages.** Source: run 9, 375 px
    screenshot of /priser (40 of 96 GSC clicks in 28 d, "polera strålkastare pris" at 2.5): H1, stars,
    the price sentence, then a before/after slider; first "Boka tid" at y 1368, calendar at 4715. /ppf,
    /polering-ppf, /stralkastarrenovering, /gula-stralkastare and /byta-stralkastare-pris had the same gap
    (run 7 wrongly listed /priser as having a first-screen CTA). `quickOffer(id)` in
    lib/content/quickOffer.ts: "<tjänst> <pris>/par · betala efter jobbet", "Vi kommer till din adress ·
    12 mån garanti · moms ingår", Välj tid (in-page on ad-landing slugs, preselects the service), Ring mig
    upp, Ring. Live at 375 px: Välj tid at y 575–621; while the cookie banner is up (top 524) it covers the
    buttons. Metric: booking_seen ÷ sessions landing on these pages, bookings; first read 12-30.
37. **Strip buttons above the cookie banner (open, test).** Source: run 9 live check. On a first visit the
    banner (top 524) covers the strip's buttons (575+). Hypothesis: a one-line price line and no "Ring mig
    upp" in the quickOffer strip (`callback={false}` on PageCtaButton) lift Välj tid to ≈ 500. Build if
    item 36's pages still show booking_seen ÷ sessions under 15 % on mobile by 12-30. Metric: same as 36.
38. **/priser strip names only Polering (open, small).** Source: run 9 review. The page sells three
    prices; the strip shows 899 kr only (the lead above names all three). Hypothesis: neutral, since 899
    is "Mest bokad"; revisit if PPF/package bookings from /priser stay at 0 while polering ones come.
    Metric: service mix of bookings landing on /priser.

## Shipped

- 2026-12-07 · Mobile picker assist: after a date tap the time grid scrolls into view; after a time tap the details
  panel scrolls into view (only when off-screen, reduced-motion aware, never focuses inputs). Waiting on data:
  judge when ≥ 60 mobile sessions reach the booking zone after the deploy (≈ 10 weeks now that scroll depth is consent-gated), metric =
  mobile sessions that type a name ÷ mobile sessions reaching the booking zone (baseline ≈ 8 / 50, 60 d vs 30 d
  windows, consent-gated so read it as a trend only).
