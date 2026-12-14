# Sales loop: done log

One line per item: date · shipped / decided / dropped / reverted · what · metric it should move · commit.

- 2026-12-07 · context · sales tools round 1 (adb790a) and round 2 (93cfc4c) were built before this loop; see docs/sales-tools/.
- 2026-12-07 · shipped · mobile picker assist: time grid / details scroll into view after date / time tap (+2 dataLayer events) · mobile name-starts ÷ booking-zone sessions · 0be03b8
- 2026-12-07 · decided · baseline funnel written to STATE.md (ROADMAP item 1 of the first version) · — · docs
- 2026-12-08 · shipped · cookieless funnel counters (booking seen/date/time/details/submit, phone, chat, callback, gift card, quote) per day × page × device × channel; privacy text sv+en · makes the funnel measurable (migration applied the same day) · b53cf01
- 2026-12-08 · decided · no Ads change (partial day after the pause); max-CPC ceiling decision after 12-10 · — · docs
- 2026-12-08 · shipped · sticky mobile booking bar ("Boka tid · pris" + call) after the hero, hidden near the form/footer; counted as sticky_book_clicked (migration 202612100001 applied) · mobile booking_seen/date_picked and mobile bookings · 1e64a0d
- 2026-12-08 · shipped · removed struck-through "before" prices (1499/2499/3499 kr) from hero, service cards, /priser, picker, FAQ, PPF pages, Lumi's knowledge and JSON-LD; hero sticker now "Fast pris" (prisinformationslagen 7 a §) · legal risk off; watch conversion on "/" and /priser · 1e64a0d (picker line went out in 5d7f582)
- 2026-12-08 · decided · no Ads change in run 3 (12-07 reviewed in run 2; today 33 impressions, 0 clicks by 11:00; "polerkit"/"slipa" already negatives) · — · docs
- 2026-12-08 · shipped · sticky bar rechecks on page-height changes; sticky_book_click to GA4 · GA4 signal · cd32b88
- 2026-12-08 · shipped · honest price anchor in the picker (fixed price, VAT; new headlights 5 000–20 000 kr each) · booking_seen → date_picked · de1ceb5
- 2026-12-08 · shipped · picker defaults to the page's own service on /ppf and /polering-ppf (was "Polering 899 kr" on the PPF page) · PPF/package submits from those pages · 6f029d5
- 2026-12-08 · shipped · hero eyebrow "Begränsat antal platser denna vecka" → "Vi kommer till dig i hela Stockholms län" (1.1 bookings/week vs ~44 open slots: scarcity not true) · legal; watch "/" booking_seen → submit · 6f029d5
- 2026-12-08 · decided · ROADMAP 5 → query rule (exclude owner IP; it was 23/157 organic-mobile sessions), 8 and 13 → next run with reasons · — · docs
- 2026-12-09 · shipped (Ads) · campaign negatives cream, kräm, slipning; "göra rent" added and removed (kept as buyer intent) · less waste on product/DIY searches · Ads change log
- 2026-12-09 · decided · Ads budget stays 60 kr despite 119.79 kr on 12-08 (Google over-delivery; 59 kr/calendar day since launch, ≈ 74 kr on the 4 serving days); max-CPC decision still after 12-10 · — · docs
- 2026-12-09 · shipped · breadcrumb home link "Start" → "Strålkastarpolering" on every cluster page and /foretag (the header logo link already says "Strålkastarpolering", so the gain is small) · GSC position of "strålkastarpolering" on "/" (6.7) · b75198b
- 2026-12-09 · decided · ROADMAP 7 closed (already in b53cf01); 13 done light; new 16 (Reco.se, owner), 17 ("polera strålkastare" split), 18 (DIY queries) · — · docs
- 2026-12-09 · shipped · kit guide title/description name Jula, Biltema, Mekonomen, Autosol + Autosol FAQ (the DIY searches it should own landed on the ad page) · GSC clicks to /polera-stralkastare-kit · c4a234c
- 2026-12-11 · decided · no Ads change: the owner paused Search himself (12-11 09:04, mobile app); not re-enabled · — · Ads report 2026-12-11
- 2026-12-11 · shipped · funnel channel ai_assistant (ChatGPT/Perplexity/Copilot/Gemini/Claude, also via utm_source), tagged referrer-less visits → referral; migration 202612110001 applied · AI booking path visible · de728a1
- 2026-12-11 · shipped · Vallentuna page: invented "Oroust" replaced by real areas (Bällsta, Ormsta, Kragstalund, Lindholmen, Karby, Brottby) · trust on the page ChatGPT sends to · de728a1
- 2026-12-11 · shipped · IndexNow key + scripts/indexnow.mjs; 54 sitemap URLs submitted (202) · ai_assistant sessions/week (≈ 3) · abc937c
- 2026-12-13 · checked · funnel counter works end to end (client beacon + endpoint + table); 12-12 zero = no one reached a form · — · STATE
- 2026-12-13 · shipped · /presentkort Christmas wording 1–24 Dec (title, eyebrow, PDF line, JSON-LD), self-expiring; breadcrumb names the brand · giftcard_requested, /presentkort sessions to 12-24 · ea02acc
- 2026-12-13 · shipped · /gula-stralkastare title/description add "framlyktor" (122 impressions at 7.5, 0 clicks) · GSC CTR 2027-01-10 · ea02acc
- 2026-12-13 · shipped · ROADMAP 21 location fact check: ~125 names checked, 9 fixes (Strawberry Arena, Sickla köpkvarter, Södra länken, Älta/Saltsjöbaden neighbours, Saltsjöbadsleden, Hågelbyleden, two tätort labels) · trust on local pages · 71868cd
- 2026-12-13 · decided · ChatGPT booking of 12-11 was cancelled on the job day; ChatGPT = 13 sessions / 0 kept bookings · — · docs
- 2026-12-13 · decided · Ads part retired from the run (account closed 12-11, API now CUSTOMER_NOT_ENABLED); new 24–27 · — · docs
- 2026-12-14 · shipped · hours follow the booking rules: picker shows the weekday 20:00 slot the server offers (grid was fixed 08–19), calendar note from live rules, Saturday (closed in admin, never booked) removed from FAQ/footer/location copy/schema.org/llms.txt, weekdays 16–21; Lumi states open days only · weekday 20:00 bookings; legal (no promised day that can't be booked) · afb2fb1
- 2026-12-14 · shipped · fact box on all 42 location pages under the lead (899 kr/par, we come to you, 45–60 min, pay after the job, 12-month guarantee) + Boka tid / Ring buttons (ROADMAP 23) · booking_seen and submit per location page · f3a074b
- 2026-12-14 · shipped · admin home "Booking steps" card (funnel_counts by step × device, 7/30 d, "could not load" state) (ROADMAP 6) · decisions on real leaks · 89365d6
- 2026-12-14 · shipped · location fact check closed: Smedby, Viby confirmed; "avfart Tumba/Hågelby" and Aspnäs (Järfälla) unverified → reworded/removed (ROADMAP 21) · trust on local pages · 8c5607e
- 2026-12-14 · decided · ROADMAP 32 (details-step callback line) waits a run so the picker change of today can be read on its own · — · docs
- 2026-12-09 · decided · ROADMAP 17 waits until 2027-01-06 (28 d after this run's link and title changes), then decide which page owns "polera strålkastare" · — · docs
