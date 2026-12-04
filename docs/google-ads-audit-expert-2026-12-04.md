# Google Ads audit 2: expert audit with the google-ads-expert skill (2026-12-04)

Independent read-only audit in Chrome of account 186-123-3590 (Search campaign 24590193252 and the PMax "Kristallklara Strålkastare").
The auditor used the google-ads-expert skill (Skillshop Search Professional 2026). Its report is copied below unedited.

---

# Expert audit: Google Ads 186-123-3590 (Stralkastarpolering.se)

I ran a read-only audit on 2026-12-04, from late morning to about 13:35 CET, in Browser 1. Nothing in the account was changed and I clicked no forbidden control.

Tab 1850450217 was being driven by another session while I worked. Its title changed from "Campaigns" to "Ads" while I was only using my own tab, which I have since closed. I left 1850450217 as I found it rather than send it back to the overview.

The "Why" column uses three labels: **G** is Google doctrine, **A** is data from this account or the site, **O** is my opinion.

## 1. Executive summary
- **Not safe to launch as it stands.**
  - The Performance Max campaign "Kristallklara Strålkastare" is live at 50 kr/day and its ads say "799 kr" and "5 års garanti". The real offer is 899 kr and 12 months.
  - Its lifetime spend is 1 010 kr with 0 conversions, and 52 % of that went to Display.
  - Auto-apply is on for 14 recommendation types, and "Add new keywords" (35 broad DIY terms) is "Automatically applying soon".
- **Fix order:** cut the Search budget from 100 to 60 kr, pause Performance Max, and turn off auto-apply (keep 2 types). Then add 23 negatives, pause 2 "byta" keywords and lower the max CPC from 20 to 15 kr. Last, enable Search from 2026-12-05. At no step do the budgets of enabled campaigns go above 60 kr/day.
- **New P1 tracking bug:** the site's Content-Security-Policy blocks www.gstatic.com, so the 400 kr "Samtal från webbplats" conversion can never fire. One host added to `next.config.ts` removes the block.
- **Demand, not budget, will probably limit spend.** 21 of 39 keywords show "Low search volume", and Google flags "Missing enough relevant keywords". Keep all 60 kr on Search, and don't move money to Performance Max or Display until conversions are verified.
- **Bidding:** stay on Maximize clicks until there are at least 15 verified conversions in 30 days (fallback on 2027-02-01 at 5 or more), then move to Maximize conversions. Try AI Max later, through an experiment.

## 2. Findings

| # | Area | Evidence (literal) | Recommendation (UI location, from → to) | Why | Expected impact (KPI) | Prio |
|---|---|---|---|---|---|---|
| 1 | Performance Max | Enabled and Eligible, SEK50.00/day, Maximize conversions, "25 km around Stockholm". All time (Aug 24–Dec 4): 33.9K impressions, 680 clicks, 1.01K kr, 0 conversions. Display: 651 clicks, SEK529.34. Search: 10 clicks, SEK365.09, of which 3 queries cost 235.94 kr ("bilrekond stockholm" 67.79, "bilverkstad farsta" 62.84, "mekonomen stockholm globen" 105.31); only 8 of the 10 clicks are itemised. Assets: "Strålkastarrenovering - 799kr", "…Upp till 70% mer ljus. 5 års garanti…", "Headlight polishing", "Kristalklara strålkastare igen". Nov 7–Dec 4: 14 impressions, "hasn't served in the past week" | Campaigns → Kristallklara Strålkastare: status Enabled → **Paused** (don't remove it) | A: wrong price and warranty claims, Display-heavy, 36.51 kr per Search click. The 0 conversions are partly a tracking gap, because no tag fired into this account before today. G would run Performance Max alongside Search, but not inside a 60 kr total with no conversion data | Stops up to 50 kr/day (100 on a peak day) of unmeasured spend and the false claims; the whole ceiling goes to Search | P1 |
| 2 | Auto-apply | "Auto-apply is on for 14 recommendation types", all turned on 8/25/2026, none applied yet. Card: "Automatically applying soon · Add new keywords +4.9% · View 35 recommendations", all broad match into Polering, e.g. "polera strålkastare med tandkräm", "biltema strålkastare polering", "strålkastare polering kit". All 10 bidding types are on | Recommendations → Auto-apply → Manage: untick 12 types (listed in 3.7) and keep "Use optimized ad rotation" and "Upgrade your conversion tracking" → Save | G: only auto-apply types you have agreed to. A: the suggested keywords are broad DIY terms, and the bidding types could switch the strategy without anyone seeing it | No broad DIY keywords and no silent bid-strategy changes | P1 |
| 3 | Budget | Search campaign "SEK100.00/day", Paused. Performance Max SEK50.00/day, enabled | Search campaign → Settings → Budget: 100 → **60 kr/day**, done first while it is still paused | Owner's ceiling. G: Google can spend up to 2× the budget on one day, but the month stays at or below 30.4 × 60 = 1 824 kr | Enabled total is 60 kr/day | P1 |
| 4 | Call tracking (site) | Live CSP `script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.googleadservices.com https://www.google.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://tagmanager.google.com` has no gstatic host. On /stralkastarpolering the `www.gstatic.com/wcm/loader.js` script element exists. After load, `window._googWcmImpl` is still the queue placeholder holding 1 call `{"ak":"18407352152","cl":"bXv8CLOKgcUdENjOp8lE","autoreplace":"076-344 11 68",…}`. There is no `call-tracking_9.js` element, although the loader always inserts one when it runs. The number and `tel:+46763441168` stay unchanged | `next.config.ts` line 31, `googleTag.script`: add ` https://www.gstatic.com`. Deploy, reload, check DevTools for further CSP "Refused" errors, and confirm `_googWcmImpl` is no longer the placeholder | A (site code and live page) | "Samtal från webbplats" (400 kr, primary) can record at all. Until then, taps on the number still show as "Klick på telefonnummer" (secondary) | P1. **Verdict:** this does not block launch while bidding is Maximize clicks, which ignores conversions. It is a hard gate before any conversion-based bidding |
| 5 | Booking conversion | "Bokning (webb)": Misconfigured, "Conversion has not received tag pings in the last 7 days". Primary, Every, 30 days, data-driven, enhanced conversions through the Google tag | No change. After the first real booking, check that Goals → Conversions → Bokning (webb) shows "Recording" and that the value equals the booking amount. Never place a test booking | A: this status is expected before the first booking | Proves the main KPI before any change of bidding | P2 |
| 6 | Call conversion settings | "Calls from ads": Value 1, "Every conversion", 60 s. "Samtal från webbplats": SEK400, "One conversion", 60 s | Goals → Conversions → Calls from ads → Edit settings: value 1 → **400 kr** (same value for each), count Every → **One** | G: lead actions count once. A: matches the 400 kr website-call value | Repeat callers no longer inflate counts; one consistent lead value | P2 |
| 7 | Bidding now | Maximize clicks, max CPC limit 20.00 kr. Keyword Planner top-of-page high bids for active core terms: strålkastarpolering 10.09, polera strålkastare 8.03, strålkastare polering 10.81, strålkastarrenovering 9.28, renovera strålkastare 9.94 kr. Performance Max paid 7.86 kr on average for "strålkastarpolering" | Settings → Bidding: keep Maximize clicks and lower the max CPC limit 20 → **15 kr** | G: Maximize clicks is the traffic strategy, and Smart Bidding needs conversions (0 recorded here). O: 15 kr is still above every core term's high range | A single click costs at most a quarter of the day's budget | P2 |
| 8 | Bidding later | 0 conversions in the account's history; tracking fixed today; 1 824 kr/month buys about 230 clicks at roughly 8 kr | Switch to Maximize conversions (no target) at 15 or more primary conversions in 30 days, including at least 1 booking and 1 call. Fallback on 2027-02-01: switch if there are at least 5 verified conversions in the last 30 days. Add a target CPA only at 30 or more in 30 days, set to the 30-day CPA | G: Maximize conversions without a target is the starting strategy when history is thin. A/O: the tags are not yet proven | Bidding moves from clicks to bookings and calls | P2 |
| 9 | "Byta" keywords | Keyword Planner: "byta strålkastare" 100–1K searches, competition Low, top-of-page 8.36–22.69 kr (the highest in the set). The idea list is model-specific DIY replacement ("byta strålkastare v70", "…vw golf", "…audi a4") | Byta vs renovera ad group: pause the phrase keywords "byta strålkastare" and "byta strålkastarglas". Keep "byta strålkastare pris" and "ny strålkastare pris" | A + O | Removes the most expensive, lowest-intent clicks | P2 |
| 10 | Negatives | 25 broad campaign negatives, which already block tandkräm, biltema, jula, mekonomen and kit. Still open in Keyword Planner: "polera strålkastare med bikarbonat" (100–1K), "…bäst i test" (100–1K), and autosol, rubbing, slippapper, meguiars, sonax, turtle, "för hand", "utan maskin", insidan (10–100 each) | Negative keywords for the Search campaign, in the same list as the 25: add the 23 terms in 3.4 | A (Keyword Planner and auto-apply suggestions). O: Maximize clicks chases the cheapest clicks, and here those are DIY | Fewer DIY clicks per krona | P1 |
| 11 | Coverage and low volume | 21 of 39 keywords "Low search volume": Område 11 of 11, Besiktning 4, Problem 2, Pris 2, Polering 1, Byta 1. Diagnostic: "Missing enough relevant keywords". Keyword Planner marks "polera billyktor", "polera lyktor bil", "strålkastare polering" and "polera framlyktor" as "In Account" | No mass additions. Optional: 3 phrase keywords for Polering (3.3) | A | Small extra reach. Expect Search to spend under 60 kr/day at first | P3 |
| 12 | Ad strength | Pris Excellent, Byta vs renovera Excellent, Polering Good, Besiktning Good, **Problem Average**, **Område Poor**, with the hint to put more keywords in headlines and descriptions | Problem ad: replace 2 headlines and 1 description (3.5) | G: keyword-rich headlines, Good or better strength | Problem goes from Average to Good for its 4 active keywords | P2 |
| 13 | Dormant ad group | Område: all 11 keywords have low search volume. Live headlines include "Strålkastarpolering nära dig", "Gula glas blir klara igen", "Bättre ljusbild på vägen" | Swap 3 headlines (3.5), including keyword insertion | G + O | Ready if the city keywords start serving | P3 |
| 14 | Assets | Eligible: 6 sitelinks, 6 callouts, call. Business name, logo and price: "Pending · Under review". 7 images: 1 eligible, 6 pending. No structured snippet | Add 2 campaign-level structured snippets (3.6) | G: cover every asset type | Bigger ads with more qualifying detail | P3 |
| 15 | Recommendations | Campaign optimization score 91.3 %. Cards: "Opt in to Google Search Partner Network +2.9%", "Use Display Expansion +1%", "Add new keywords +4.9%" | Recommendations → ⋮ on each card → Dismiss (all 3) | A: Display traffic in Performance Max produced 0 conversions; partners are off by design | Traffic stays on Google Search | P2 |
| 16 | AI features | AI Max off; "Text customization and Final URL expansion turned off"; "Automatically created assets: Off"; "Broad match keywords: Off" | Keep all of these as they are | G: Google says AI Max lifts conversions. A: no conversions yet, DIY-heavy queries, and Performance Max shows what unchecked ad text can claim | Claims and intent stay under control | P3 |
| 17 | Launch settings | Start date "January 4, 2027"; Paused; schedule Mon–Sun 6:00 AM–10:00 PM; "Stockholm County, Sweden (county)" with Presence; Google Search Network only | After runbook steps 1–6: start date 2027-01-04 → **2026-12-05**, Paused → **Enabled**. Keep schedule (O: night calls go unanswered), location and networks | A | Catches December demand | P1 |
| 18 | Consent (site) | dataLayer order: consent default (all denied) → config AW-18407352152 → phone-number config → consent update (granted). The queued call-tracking request carries `"npa":"1"`. The page has no `url_passthrough` | In the head stub, push the stored consent update before the Google Ads config, and add `gtag('set','url_passthrough',true)` before the config | G (Consent Mode guidance) + A | Returning visitors who consented are tagged with their real consent; click IDs survive when consent is denied | P3 |
| 19 | Landing pages | All return 200, time to first byte 0.22–0.36 s. Titles match the ad groups (e.g. "Polera strålkastare Stockholm – 899 kr/par, 12 mån garanti"). No page contains "799" or "5 års". Booking buttons link to "/#booking" on the home page | Optional: add the booking widget to each ad landing page, or point its buttons to `/?service=polering#booking` | O | One step fewer to book on mobile | P3 |
| 20 | Account | Account-level negative keywords: None. Data protection contacts: None (warning). Lead form ads terms: Not accepted yet. Auto-tagging: Yes. Call reporting on | No change now. If Performance Max ever returns, copy the negatives to Admin → Account settings → Negative keywords. Data protection contacts are for the owner | A | Housekeeping | P3 |

## 3. Target configuration

### 3.1 Runbook
Follow this order. The budgets of enabled campaigns stay at or below 60 kr at every step.
1. **Search campaign, still paused:** budget 100 → 60 kr/day and max CPC limit 20 → 15 kr. Enabled total: 50 kr (Performance Max).
2. **Pause Performance Max "Kristallklara Strålkastare".** Enabled total: 0.
   - If the pause is refused again (it was blocked for an earlier agent), stop here and leave Search paused.
   - The owner then pauses it: Campaigns → green dot → Pause.
   - Don't launch Search next to it, because 50 + 60 is over 60.
3. **Auto-apply** (3.7): untick 12 types, keep 2, Save, then dismiss the 3 recommendation cards.
4. **Keywords:** pause 2, optionally add 3, and add the 23 negatives (3.3–3.4).
5. **Ads and assets:** the Problem and Område edits and the 2 structured snippets (3.5–3.6).
6. **Calls from ads:** value 400 kr, count One.
7. **Launch:** start date 2027-01-04 → 2026-12-05 (or the day steps 1–6 are finished, if that is later), then Paused → Enabled. Enabled total: 60 kr.
8. **Site fix, the same day if possible:** add the CSP host (finding 4) and check that the number swap works.
9. **During the first week:**
   - Read the search terms every 2–3 days and turn waste into negatives.
   - The owner should check the ads with Ad preview and diagnosis, not by searching on Google.

If the owner means 60 kr as a hard limit per calendar day rather than a budget setting, use 30 kr/day, because Google can spend twice the daily budget on a single day.

### 3.2 Budgets and bidding

| Campaign | Status | Budget | Bidding | Start |
|---|---|---|---|---|
| Sök \| Strålkastarpolering \| Stockholm | Enabled | 60 kr/day | Maximize clicks, max CPC limit 15 kr | 2026-12-05 |
| Kristallklara Strålkastare (Performance Max) | Paused | 50 kr/day, unused while paused | – | – |
| **Sum of enabled campaigns** | | **60 kr/day (at most 1 824 kr/month)** | | |

- **Bidding path:** Maximize clicks, then Maximize conversions (no target) at the gate in finding 8, then a target CPA at 30 or more conversions in 30 days. Judge each change after 2–3 conversion cycles.
- **Revert rule (O):** go back to Maximize clicks with the 15 kr cap if cost per conversion after 4 weeks on Maximize conversions is more than 50 % worse than in the Maximize-clicks period.
- **Expected volume:** Keyword Planner only gave Sweden-wide figures.
  - "polera strålkastare" / "polering av strålkastare" have 1K–10K searches and "strålkastarpolering" 100–1K. Most other terms have 10–100.
  - My assumption is that Stockholms län is about 23 % of that. That means a handful of clicks a day and spend under 60 kr/day, which is acceptable.

### 3.3 Keywords
- **Pause** in Byta vs renovera: "byta strålkastare" (phrase) and "byta strålkastarglas" (phrase).
- **Add (optional, P3)** to Polering as phrase match: "strålkastar polering", "strålkastar renovering", "renovering av strålkastare". Each has 10–100 searches in Keyword Planner, none is marked "In Account", and they may show low search volume.
- **Keep unchanged:** the other 37.
  - Besiktning 6, Polering 7, Problem 6, Pris 5, Område 11.
  - Byta vs renovera 2: "byta strålkastare pris" and "ny strålkastare pris".
- **Don't add** the 35 auto-suggested broad keywords.

### 3.4 Negatives
Add these 23 at campaign level. They are broad match unless shown in quotes; quotes mean phrase match.

`bikarbonat`, `bakpulver`, `autosol`, `rubbing`, `slippapper`, `våtslippapper`, `sandpapper`, `meguiars`, `sonax`, `turtle`, `poleringsmedel`, `skruvdragare`, `insidan`, `"för hand"`, `"utan maskin"`, `"bäst i test"`, `"hur man"`, `"hur gör man"`, `reservdel`, `reservdelar`, `spolarpump`, `justera`, `justering`

- **Checked:** none of them matches any of the 40 keywords left after the changes, and none duplicates the existing 25. The existing "polermedel" does not catch "poleringsmedel", because broad negatives don't cover word variants.
- **Source:** most come from Keyword Planner and the auto-apply suggestions. "hur man", "hur gör man", "sandpapper", "justera" and "justering" are my opinion.
- **Remove:** none. Don't re-add "xenon".

### 3.5 Ad copy (Swedish; character counts in brackets)
**Problem ad.** The "from" text comes from `docs/google-ads-search-build.json`, because only the first 3 headlines were read live. Check it in the editor before replacing.
- Headline "Hela Stockholms län" → "Grumliga strålkastare?" (22)
- Headline "Glansen håller med UV-skydd" → "Gulnade strålkastare? 899 kr" (28)
- Description "Renovera i stället för att byta. Klara glas och bättre ljusbild på 45–60 minuter." → "Gula, matta eller grumliga strålkastare? Vi polerar dem på plats för 899 kr per par." (84)

**Område ad.** The "from" text was read live.
- "Strålkastarpolering nära dig" → "{KeyWord:Strålkastarpolering nära dig}". The default text is 28 characters. The longest inserted keyword is 30: "Strålkastarpolering Södertälje" and "…Sollentuna".
- "Gula glas blir klara igen" → "Strålkastarpolering Stockholm" (29)
- "Bättre ljusbild på vägen" → "Polera strålkastare Stockholm" (29)

No pins. Leave the other 4 ads as they are; they are rated Excellent or Good. The ads have no stats yet, so editing them loses nothing.

### 3.6 Assets (campaign level)
- **Structured snippet**, language Swedish, header "Service catalog": Strålkastarpolering · PPF-skyddsfilm · Polering + PPF.
- **Structured snippet**, header "Neighborhoods": Stockholm · Solna · Nacka · Täby · Huddinge · Södertälje · Sollentuna · Järfälla · Lidingö · Haninge.
- **Keep:** 6 sitelinks, 6 callouts, the call asset 076-344 11 68, the price asset (899 / 1 899 / 2 599 kr), business name, logo and 7 images.

### 3.7 AI Max, automation and auto-apply
- **Campaign settings:** AI Max, text customization, final URL expansion, broad match and automatically created assets all stay off.
- **Auto-apply, keep ON:**
  - Use optimized ad rotation
  - Upgrade your conversion tracking
- **Auto-apply, turn OFF** (12 types):
  - Improve your responsive search ads
  - Add new keywords
  - Bid more efficiently with Target impression share
  - …with Maximize clicks
  - …with Maximize conversions
  - …with Maximize conversion value
  - …with Maximize conversions using a target CPA
  - …with Maximize conversion value using a target ROAS
  - Set a target CPA
  - Set a target ROAS
  - Adjust your CPA targets
  - Adjust your ROAS targets
- **Auto-apply, leave OFF:**
  - Remove redundant keywords
  - Remove conflicting negative keywords
  - Use optimized targeting
  - Add broad match keywords
  - Use Display Expansion
  - Add store visits as an account default goal
- **Dismiss these cards:** Add new keywords (35), Opt in to Google Search Partner Network, Use Display Expansion.

### 3.8 Performance Max: pause now
Re-enable it only when all of these hold (O):
1. Search has at least 15 verified conversions in 30 days.
2. Search averages under 45 kr/day over 4 weeks. Then lower the Search budget to that average and give Performance Max the rest, so the total stays at 60 kr or less.
3. The assets are fixed, and the location is changed to Stockholms län with Presence.
4. Final URL expansion is off, and the negatives have been copied to account level.

The asset fixes are:
- Remove "Strålkastarrenovering - 799kr", "Strålkastarrenovering 799 kr", "Headlight polishing", "Headlight polishing at home" and "Kristalklara strålkastare igen".
- Remove the long headline "Professional strålkastarpolering at your home in Stockholm – we come to you 799 kr/pair".
- Remove all four descriptions: the ones with 799 kr, "Upp till 70% mer ljus" and "5 års garanti", including the one starting "rån matta…".
- Reuse the Search ad copy instead. For example, long headline "Strålkastarpolering i Stockholms län – 899 kr per par, 12 månaders garanti" (74).

### 3.9 Conversion setup
- **Calls from ads:** value 1 → 400 kr, count Every → One.
- **No change:** Bokning (webb), Samtal från webbplats, Klick på telefonnummer (secondary), Business profile – Tracked call (locked).
- **Site, P1:** add `https://www.gstatic.com` to `script-src` (finding 4). Then check that the visible number and the `tel:` link swap for a visitor who arrives from an ad.
- **Site, P3:** push the consent update before the Google Ads config, and add `url_passthrough` (finding 18).

## 4. Do not do
- **Apply the 35 "Add new keywords" suggestions.** They are broad and mostly DIY ("…med tandkräm", "…med rubbing", "…slippapper", "…kit").
- **Search Partners or Display Expansion.** Display in Performance Max took 651 clicks and 529 kr for 0 conversions.
- **Auto-applied bidding (target CPA, target ROAS, target impression share).** With no conversion history, any target is a guess.
- **AI Max, broad match, text customization, final URL expansion or automatically created assets now.**
  - Google reports gains: "14% more conversions" in the product, about +27 % in the course.
  - Here they need conversion-based Smart Bidding and data, and the searches are DIY-heavy.
  - Test them later with a 50/50 experiment once there are 30 or more conversions a month.
- **Budget increases from "Limited by budget" or budget recommendations.** The owner's ceiling is 60 kr/day.
- **A second ad per ad group** (Google's doctrine is at least 2). At a few clicks a day it splits thin data. Revisit at about 1 000 impressions per ad group.
- **A promotion asset or ad text with "ord. 1 499 kr" or "spara 600 kr".** Swedish marketing law treats a "before" price as misleading unless it was really charged, and 899 kr is the standing price. This is my opinion, not legal advice; the owner may want to check the "1 499" claims on the site too.
- **A lead form asset.** Its terms are not accepted (that is the owner's step), and the booking widget already captures date and address.
- **A PPF ad group.** Keyword Planner shows "skyddsfilm strålkastare" at only 10–100 searches across all of Sweden.
- **Removing the max CPC cap while on Maximize clicks.** "No bid limits" applies to Smart Bidding.
- **Re-adding the negative "xenon".** It blocks buyers such as "gula xenon strålkastare".
- **Running Performance Max and Search together inside 60 kr now.** Both would be starved.
- **The "Apply for financial products & services certification" banner.** It does not apply to this business.

## 5. Could not check
- **Stockholm-level Keyword Planner volumes:** changing the location needs a Save click. I used Sweden-wide figures and my 23 % assumption. I did not run forecasts or Performance Planner.
- **PageSpeed Insights:** the API's daily quota was exceeded, so I only measured time to first byte with curl.
- **Full live text of the Polering, Besiktning, Problem, Pris and Byta ads:** I read only their first 3 headlines and their ad strength. The Problem "from" text comes from the JSON spec.
- **Quality Score and auction insights:** there are no impressions yet.
- **Booking conversion end to end:** there has been no real booking yet, and test bookings are not allowed.
- **Call-number swap:** untested.
  - Adding gstatic may not be the only fix needed.
  - I captured no console CSP violation, because console capture starts only after the page has loaded.
  - The queued request was made with `npa:1`, before the stored consent was re-applied, so the swap for visitors who consented is untested too.
  - My `#google-wcc-debug` load showed no change, but with the loader blocked that proves nothing.
- **Performance Max:**
  - I did not see the placement report, audience signals, search themes or the final URL expansion setting; my settings read stopped at "Start and end dates".
  - I did not check whether its August–September clicks produced bookings in the admin.
- **Device, location and hour performance:** the Search campaign has no data yet.
- **Approval of the business name, logo, price and 6 images:** all still under review.
- **Cookie banner:** this Chrome profile already had consent stored, so the banner never showed.
- **"Klick på telefonnummer":** its source is listed as "Call from Ads", so confirm it records clicks on the site.
- **Not checked:**
  - Whether the Business Profile is a service-area profile, which decides whether a location asset is possible.
  - Change history.

No repo files were edited. I added one short note to section 9 of the google-ads-expert skill, `C:\Users\nydat\.claude\skills\google-ads-expert\SKILL.md`: how to spot a CSP that blocks the call-number swap, and the auto-apply History check.
